"use client";
import { useEffect, useMemo, useRef, useState } from "react";

import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
  Send,
} from "lucide-react";
import {
  MAX_PARTS,
  measure,
  platforms,
  variants,
  type Measure,
  type Platform,
} from "../../lib/formats";
import type { SavedPost } from "./saved-posts";
import { checkTags, secret } from "../../lib/ping";
import type {
  Account,
  AccountsResponse,
  PostedPart,
  SocialPlatform,
} from "../../lib/social/types";
import { AccountAvatar } from "./social-avatar";
import PostPreviewPanel, { type PreviewAuthor } from "./PostPreviewPanel";
import PlatformMark from "./PlatformMark";
import type { PreviewIdentity } from "./social-previews";
import type { LinkedInDisplay, LinkedInStatus } from "./linkedin-connect";
import LinkedInPublish from "./linkedin-publish";
import type { XDisplay, XStatus } from "./x-connect";
import XPublish from "./x-publish";

const IDENTITY_KEY = "ping-preview-identity-v1";
const RADAR_PREFILL_KEY = "ping-radar-prefill-v1";

type StatusKind = "ok" | "error" | "info";
type Status = { kind: StatusKind; text: string };
type SavedIdentity = {
  name: string;
  handle: string;
  headline: string;
  avatar: string;
};

type ConfirmTarget = {
  tab: Platform;
  platformId: SocialPlatform;
  label: string;
  account: Account;
  parts: string[];
};

type Result = {
  tab: Platform;
  platformId: SocialPlatform;
  label: string;
  ok: boolean;
  posted: PostedPart[];
  parts: string[];
  error?: string;
  reconnect?: boolean;
  partial?: boolean;
  unclear?: boolean;
  unclearAt?: number;
  resumeToken?: string;
};

const SLUG: Record<Platform, string> = {
  LinkedIn: "linkedin",
  X: "x",
  "X thread": "x-thread",
  Threads: "threads",
};
const SOCIAL_ID: Record<Platform, SocialPlatform> = {
  LinkedIn: "linkedin",
  X: "x",
  "X thread": "x",
  Threads: "threads",
};
const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  linkedin: "LinkedIn",
  x: "x.com",
  threads: "Threads",
};
const TAB_LABEL: Record<Platform, string> = {
  LinkedIn: "LinkedIn",
  X: "x.com",
  "X thread": "x.com thread",
  Threads: "Threads",
};
const tabLabel = (tab: Platform) => TAB_LABEL[tab];

function safeUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : "";
}

function countLabel(m: Measure) {
  return m.length + "/" + m.limit;
}

function countClass(m: Measure) {
  if (!m.valid || m.invalidCharacters) return "variant-count over";
  if (m.length > m.limit * 0.9) return "variant-count near";
  return "variant-count";
}

function postedFrom(value: unknown): PostedPart[] {
  if (!Array.isArray(value)) return [];
  const out: PostedPart[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.index === "number" &&
      typeof row.id === "string" &&
      typeof row.url === "string"
    )
      out.push({ index: row.index, id: row.id, url: row.url });
  }
  return out;
}

export function Variants({
  initialPost,
  onSave,
  text,
  accounts,
  linkedInDisplay,
  linkedInStatus,
  linkedInError,
  onLinkedInRefresh,
  xDisplay,
  xStatus,
  xError,
  onXRefresh,

  allowPublish,
  onAccountsChanged,
  onPlatformEditsChange,
  requireTags,
}: {
  initialPost: SavedPost | null;
  onSave: (snapshot: Omit<SavedPost, "id" | "time">) => boolean;
  text: string;
  accounts: AccountsResponse["accounts"] | null;
  linkedInDisplay: LinkedInDisplay | null;
  linkedInStatus: LinkedInStatus | null;
  linkedInError: boolean;
  onLinkedInRefresh: () => unknown;
  xDisplay: XDisplay | null;
  xStatus: XStatus | null;
  xError: boolean;
  onXRefresh: () => unknown;

  allowPublish: boolean;
  onAccountsChanged: () => unknown;
  onPlatformEditsChange?: (edited: string) => void;
  requireTags: boolean;
}) {
  const [tab, selectTab] = useState<Platform>(
    initialPost?.platform ?? "LinkedIn",
  );
  const [sourceText, setSourceText] = useState(text);
  const [edited, setEdited] = useState<Partial<Record<Platform, string[]>>>(
    initialPost ? { [initialPost.platform]: initialPost.parts } : {},
  );
  const [status, setStatus] = useState<Partial<Record<Platform, Status>>>({});
  const [results, setResults] = useState<Partial<Record<Platform, Result>>>({});
  const [savedIdentity, setSavedIdentity] = useState<SavedIdentity | null>(
    null,
  );
  const [confirming, setConfirming] = useState<ConfirmTarget | null>(null);
  const [publishing, setPublishing] = useState(false);
  const inFlight = useRef(false);
  const confirmButton = useRef<HTMLButtonElement>(null);

  // Editing the source draft resets every variant edit and any stale status.
  if (sourceText !== text) {
    setSourceText(text);
    setEdited({});
    setStatus({});
    setResults({});
    setConfirming(null);
  }

  const generated = useMemo(
    () =>
      Object.fromEntries(
        platforms.map((p) => [p, variants(text, p)]),
      ) as Record<Platform, string[]>,
    [text],
  );

  const editedPlatforms = platforms
    .filter((platform) => {
      const current = edited[platform];
      const original = generated[platform];
      return (
        current &&
        (current.length !== original.length ||
          current.some((part, index) => part !== original[index]))
      );
    })
    .map(tabLabel)
    .join(", ");

  useEffect(() => {
    onPlatformEditsChange?.(editedPlatforms);
  }, [editedPlatforms, onPlatformEditsChange]);

  useEffect(() => {
    try {
      if (!allowPublish) return;
      const raw = localStorage.getItem(IDENTITY_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<SavedIdentity> | null;
      if (!data || typeof data !== "object") return;
      const next: SavedIdentity = {
        name: typeof data.name === "string" ? data.name : "",
        handle: typeof data.handle === "string" ? data.handle : "",
        headline: typeof data.headline === "string" ? data.headline : "",
        avatar: typeof data.avatar === "string" ? data.avatar : "",
      };
      if (next.name || next.handle || next.headline || next.avatar)
        setSavedIdentity(next);
    } catch {
      // Preview identity is optional; previews still work without storage.
    }
  }, []);

  const confirmingOpen = confirming !== null;
  useEffect(() => {
    if (!confirmingOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    confirmButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !inFlight.current) setConfirming(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [confirmingOpen]);

  const parts = edited[tab] ?? generated[tab];
  const joined = parts.join("\n");
  const unsafe = secret(joined);
  const tagIssues = checkTags(joined);
  const missingTags = requireTags ? tagIssues : [];
  const counts = parts.map((part) => measure(tab, part));
  const emptyParts = parts.some((part) => !part.trim());
  const overCounts = counts.filter((m) => !m.ok);
  const tooManyParts = parts.length > MAX_PARTS;
  const blocked =
    unsafe ||
    missingTags.length > 0 ||
    emptyParts ||
    overCounts.length > 0 ||
    tooManyParts;

  const socialId = SOCIAL_ID[tab];
  const platformLabel = PLATFORM_LABEL[socialId];
  // LinkedIn and x.com use their own connection cards and publish components
  // below, so the legacy generic sessions for those platforms are ignored here.
  // Threads keeps using the generic connection and publish flow.
  const isX = tab === "X" || tab === "X thread";
  const connected =
    tab !== "Threads" ? null : (accounts?.[socialId]?.account ?? null);
  const configured =
    tab !== "Threads" ? false : (accounts?.[socialId]?.configured ?? false);
  const savedTabResult = results[tab];

  const identity: PreviewIdentity = {
    name: savedIdentity?.name.trim() || connected?.name || "Your name",
    handle: savedIdentity?.handle.trim() || connected?.handle || "yourhandle",
    avatar: savedIdentity?.avatar.trim() || connected?.avatar || "",
    headline:
      savedIdentity?.headline.trim() ||
      connected?.headline ||
      (tab === "LinkedIn" ? "Your headline" : ""),
  };
  const previewIdentity =
    tab === "LinkedIn" && linkedInDisplay
      ? {
          ...identity,
          name: linkedInDisplay.name,
          avatar: linkedInDisplay.avatar || "",
          headline: linkedInDisplay.headline || "Your headline",
        }
      : isX && xDisplay
        ? {
            ...identity,
            name: xDisplay.name,
            handle: xDisplay.handle,
          }
        : identity;
  const previewAvatar = (previewIdentity.avatar || "").trim();
  const previewAuthor: PreviewAuthor = {
    name: previewIdentity.name,
    handle: previewIdentity.handle.trim().replace(/^@+/, ""),
    headline: previewIdentity.headline || "",
    avatar: /^(https?:\/\/|data:image\/)/i.test(previewAvatar)
      ? previewAvatar
      : undefined,
  };

  const isThread = tab === "X thread" || tab === "Threads";
  const isChain = isThread && parts.length > 1;

  function setTab(next: Platform) {
    selectTab(next);
  }

  function onTabKey(event: React.KeyboardEvent, index: number) {
    const views = ["LinkedIn", "X", "Threads"] as const;
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % views.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + views.length) % views.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = views.length - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const next = views[nextIndex];
    setTab(next);
    document.getElementById("variant-tab-" + SLUG[next])?.focus();
  }

  function setTabStatus(next: Status | undefined) {
    setStatus((old) => ({ ...old, [tab]: next }));
  }

  function updatePart(index: number, value: string) {
    const next = parts.slice();
    next[index] = value;
    setEdited((old) => ({ ...old, [tab]: next }));
    setStatus((old) => ({ ...old, [tab]: undefined }));
    setResults((old) => ({ ...old, [tab]: undefined }));
  }

  function updateIdentity(field: keyof SavedIdentity, value: string) {
    const next: SavedIdentity = {
      name: savedIdentity?.name ?? "",
      handle: savedIdentity?.handle ?? "",
      headline: savedIdentity?.headline ?? "",
      avatar: savedIdentity?.avatar ?? "",
      [field]: value,
    };
    if (!next.name && !next.handle && !next.headline && !next.avatar) {
      setSavedIdentity(null);
      try {
        localStorage.removeItem(IDENTITY_KEY);
      } catch {
        // Ignore storage failures.
      }
      return;
    }
    setSavedIdentity(next);
    try {
      localStorage.setItem(IDENTITY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures; the preview still updates for this visit.
    }
  }

  function resetIdentity() {
    setSavedIdentity(null);
    try {
      localStorage.removeItem(IDENTITY_KEY);
    } catch {
      // Ignore storage failures.
    }
  }

  async function copyText(value: string, okMessage: string) {
    if (blocked) return;
    try {
      await navigator.clipboard.writeText(value);
      setTabStatus({ kind: "ok", text: okMessage });
    } catch {
      setTabStatus({
        kind: "error",
        text: "Clipboard unavailable. Select the text and copy it manually.",
      });
    }
  }

  async function openComposer() {
    if (blocked) return;
    if (tab === "LinkedIn") {
      try {
        await navigator.clipboard.writeText(parts[0]);
      } catch {
        setTabStatus({
          kind: "error",
          text: "Could not copy the text, so the LinkedIn composer was not opened. Copy it manually.",
        });
        return;
      }
      // Best-known composer entry point; LinkedIn has no documented text prefill.
      window.open(
        "https://www.linkedin.com/feed/?shareActive=true",
        "_blank",
        "noopener,noreferrer",
      );
      setTabStatus({
        kind: "ok",
        text: "LinkedIn text copied. Paste it into the composer that opened.",
      });
      return;
    }
    const url =
      tab === "Threads"
        ? "https://www.threads.com/intent/post?text=" +
          encodeURIComponent(parts[0])
        : "https://x.com/intent/tweet?text=" + encodeURIComponent(parts[0]);
    window.open(url, "_blank", "noopener,noreferrer");
    setTabStatus({
      kind: "ok",
      text:
        tab === "Threads"
          ? "Opened the Threads composer. Review the post there before sending."
          : "Opened the x.com composer. Review the post there before sending.",
    });
  }

  function openConfirm() {
    if (!allowPublish || blocked || !connected || inFlight.current) return;
    setConfirming({
      tab,
      platformId: socialId,
      label: platformLabel,
      account: connected,
      parts: parts.slice(),
    });
  }

  async function runPublish(target: ConfirmTarget, resumeToken?: string) {
    if (inFlight.current) return;
    const liveAccount = accounts?.[target.platformId]?.account;
    if (!allowPublish || !liveAccount || liveAccount.id !== target.account.id) {
      setConfirming(null);
      setStatus((old) => ({
        ...old,
        [target.tab]: {
          kind: "error",
          text:
            "Your " +
            target.label +
            " connection changed. Reconnect " +
            target.label +
            " before publishing.",
        },
      }));
      return;
    }
    // Re-check on the client right before sending; the server checks again.
    if (
      secret(target.parts.join("\n")) ||
      checkTags(target.parts.join("\n")).length
    ) {
      setConfirming(null);
      setStatus((old) => ({
        ...old,
        [target.tab]: {
          kind: "error",
          text: "Remove possible credentials and include each event tag exactly once before publishing.",
        },
      }));
      return;
    }

    inFlight.current = true;
    setPublishing(true);
    let res: Response | null = null;
    let data: Record<string, unknown> | null = null;
    try {
      try {
        res = await fetch("/api/publish/" + target.platformId, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            parts: target.parts,
            confirm: true,
            account: target.account.id,
            resumeToken,
          }),
        });
        const raw: unknown = await res.json().catch(() => null);
        data =
          raw && typeof raw === "object" && !Array.isArray(raw)
            ? (raw as Record<string, unknown>)
            : null;
      } catch {
        res = null;
        data = null;
      }

      let result: Result;
      if (res && res.ok && data?.ok === true) {
        result = {
          tab: target.tab,
          platformId: target.platformId,
          label: target.label,
          ok: true,
          posted: postedFrom(data.posted),
          parts: target.parts,
        };
      } else if (res && data) {
        const reconnect = data.reconnect === true || res.status === 401;
        result = {
          tab: target.tab,
          platformId: target.platformId,
          label: target.label,
          ok: false,
          posted: postedFrom(data.posted),
          parts: target.parts,
          error:
            typeof data.error === "string" && data.error
              ? data.error
              : "The " + target.label + " post was not accepted.",
          reconnect,
          partial: data.partial === true,
          unclear: data.unclear === true,
          unclearAt:
            typeof data.unclearAt === "number" ? data.unclearAt : undefined,
          resumeToken:
            typeof data.resumeToken === "string" && data.resumeToken
              ? data.resumeToken
              : undefined,
        };
      } else {
        // No readable answer from the server (network drop, proxy timeout,
        // HTML error page): the post may exist, so never retry automatically.
        result = {
          tab: target.tab,
          platformId: target.platformId,
          label: target.label,
          ok: false,
          posted: [],
          parts: target.parts,
          unclear: true,
          error:
            "Could not confirm whether " +
            target.label +
            " published anything. Check your " +
            target.label +
            " account before trying again.",
        };
      }

      setResults((old) => ({ ...old, [target.tab]: result }));
      setStatus((old) => ({ ...old, [target.tab]: undefined }));
      setConfirming(null);
      if (result.reconnect) void onAccountsChanged();
    } finally {
      inFlight.current = false;
      setPublishing(false);
    }
  }

  function resumePublish(result: Result) {
    if (inFlight.current || !result.resumeToken) return;
    const account = accounts?.[result.platformId]?.account;
    if (!account) return;
    void runPublish(
      {
        tab: result.tab,
        platformId: result.platformId,
        label: result.label,
        account,
        parts: result.parts,
      },
      result.resumeToken,
    );
  }

  function storeRadarPrefill(result: Result) {
    const url = result.posted[0]?.url;
    if (!url || !safeUrl(url)) return;
    const summary = result.parts.join("\n\n").trim().slice(0, 6000);
    try {
      // Radar reads this once on /radar?log=1 and then removes it.
      localStorage.setItem(
        RADAR_PREFILL_KEY,
        JSON.stringify({ url, text: summary }),
      );
    } catch {
      // The link still works; the user can paste manually on Radar.
    }
  }

  let blockingMessage = "";
  if (unsafe)
    blockingMessage =
      "Remove possible credentials before copying, opening or publishing.";
  else if (missingTags.length)
    blockingMessage =
      "Include each event tag exactly once: " + missingTags.join(" ");
  else if (tooManyParts)
    blockingMessage =
      "This would be " +
      parts.length +
      " parts; the studio sends at most " +
      MAX_PARTS +
      " in one thread.";
  else if (emptyParts) blockingMessage = "Every part needs some text.";
  else if (overCounts.length) {
    const first = overCounts[0];
    if (first.length > first.limit) {
      if (tab === "LinkedIn")
        blockingMessage =
          "LinkedIn allows " +
          first.limit +
          " characters; this post is " +
          first.length +
          ".";
      else if (tab === "X")
        blockingMessage =
          "Shorten this X post to 280 characters or split it into a thread.";
      else if (tab === "X thread")
        blockingMessage =
          "Every part must fit x.com's " + first.limit + "-character limit.";
      else
        blockingMessage =
          "Every part must fit Threads' " + first.limit + " character limit.";
    } else {
      blockingMessage = "x.com may reject some characters in this post.";
    }
  }

  const activeStatus = status[tab];
  const canPost = allowPublish && !blocked && !tagIssues.length;
  const needsPublishTags =
    allowPublish &&
    !blocked &&
    tagIssues.length > 0 &&
    ((tab === "LinkedIn" &&
      linkedInStatus?.connected &&
      linkedInStatus.publishEnabled) ||
      (tab === "X" && xStatus?.connected && xStatus.publishing) ||
      (tab === "Threads" && connected));
  const canPublishNow = canPost && configured && !!connected;
  const linkedInText = parts[0] ?? "";
  const xText = parts[0] ?? "";

  return (
    <div className="variants">
      <div
        className="row switch variant-tabs"
        role="tablist"
        aria-label="Social preview"
      >
        {(["LinkedIn", "X", "Threads"] as const).map((p, index) => (
          <button
            key={p}
            type="button"
            role="tab"
            id={"variant-tab-" + SLUG[p]}
            aria-selected={p === (tab === "X thread" ? "X" : tab)}
            aria-controls={"variant-panel-" + SLUG[p]}
            tabIndex={p === (tab === "X thread" ? "X" : tab) ? 0 : -1}
            onClick={() => setTab(p)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            <PlatformMark
              platform={
                p === "LinkedIn"
                  ? "linkedin"
                  : p === "Threads"
                    ? "threads"
                    : "x"
              }
            />{" "}
            {tabLabel(p)}
          </button>
        ))}
      </div>
      <div className="share-columns">
        <div
          className="platform-preview"
          role="tabpanel"
          id={"variant-panel-" + SLUG[tab === "X thread" ? "X" : tab]}
          aria-labelledby={
            "variant-tab-" + SLUG[tab === "X thread" ? "X" : tab]
          }
        >
          <PostPreviewPanel
            platform={
              tab === "LinkedIn"
                ? "linkedin"
                : tab === "Threads"
                  ? "threads"
                  : "x"
            }
            posts={parts}
            author={previewAuthor}
            connected={
              !!(
                connected ||
                (tab === "LinkedIn" && linkedInDisplay) ||
                (isX && xDisplay)
              ) && allowPublish
            }
          />
        </div>
        <div className="variant-panel">
          <h4>{tabLabel(tab)} draft</h4>
          {(tab === "X" || tab === "X thread") && (
            <label className="thread-option">
              <input
                type="checkbox"
                checked={tab === "X thread"}
                onChange={(event) =>
                  setTab(event.target.checked ? "X thread" : "X")
                }
              />
              Split into an x.com thread
            </label>
          )}
          {allowPublish && (
            <details className="preview-as">
              <summary>Preview as</summary>
              <div className="preview-as-grid">
                <label>
                  Preview name
                  <input
                    type="text"
                    value={savedIdentity?.name ?? ""}
                    placeholder={connected?.name || "Your name"}
                    autoComplete="off"
                    onChange={(e) => updateIdentity("name", e.target.value)}
                  />
                </label>
                <label>
                  Preview handle
                  <input
                    type="text"
                    value={savedIdentity?.handle ?? ""}
                    placeholder={connected?.handle || "yourhandle"}
                    autoComplete="off"
                    onChange={(e) => updateIdentity("handle", e.target.value)}
                  />
                </label>
                <label>
                  Preview headline
                  <input
                    type="text"
                    value={savedIdentity?.headline ?? ""}
                    placeholder={connected?.headline || "Your headline"}
                    autoComplete="off"
                    onChange={(e) => updateIdentity("headline", e.target.value)}
                  />
                </label>
                <label className="preview-as-wide">
                  Preview avatar URL
                  <input
                    type="url"
                    inputMode="url"
                    value={savedIdentity?.avatar ?? ""}
                    placeholder={connected?.avatar || "https://… (optional)"}
                    autoComplete="off"
                    onChange={(e) => updateIdentity("avatar", e.target.value)}
                  />
                </label>
              </div>
              <div className="preview-as-foot">
                <small>
                  {connected
                    ? "Blank fields use your connected " +
                      platformLabel +
                      " account. Saved only in this browser."
                    : "Saved only in this browser. Leave blank to preview placeholder details."}
                </small>
                {savedIdentity && (
                  <button
                    type="button"
                    className="link-button"
                    onClick={resetIdentity}
                  >
                    Clear preview details
                  </button>
                )}
              </div>
            </details>
          )}

          <div className="variant-editor">
            {parts.map((part, index) => {
              const m = counts[index];
              const label = parts.length > 1 ? " part " + (index + 1) : "";
              return (
                <div className="variant-part" key={index}>
                  {parts.length > 1 && (
                    <div className="variant-part-head">
                      <small>
                        Part {index + 1} of {parts.length}
                      </small>
                      <span className={countClass(m)}>{countLabel(m)}</span>
                    </div>
                  )}
                  <textarea
                    aria-label={tabLabel(tab) + label}
                    rows={parts.length > 1 ? 4 : tab === "LinkedIn" ? 9 : 6}
                    value={part}
                    spellCheck
                    onChange={(e) => updatePart(index, e.target.value)}
                  />
                  {parts.length === 1 && (
                    <div className="variant-meta">
                      <span className={countClass(counts[0])}>
                        {countLabel(counts[0])}
                      </span>
                      <span className="variant-hint">
                        {tab === "LinkedIn"
                          ? "Plain text with source links."
                          : tab === "Threads"
                            ? "Up to 500 characters per post."
                            : "Links count as 23 characters each."}
                      </span>
                    </div>
                  )}
                  {parts.length > 1 && (
                    <div className="variant-meta">
                      <span className="variant-hint">
                        {tab === "X thread"
                          ? "Replies stay connected in this order."
                          : "Posts stay connected in this order."}
                      </span>
                      <button
                        type="button"
                        className="btn"
                        disabled={blocked}
                        onClick={() =>
                          copyText(
                            part,
                            "Copied part " +
                              (index + 1) +
                              " of " +
                              parts.length +
                              ".",
                          )
                        }
                      >
                        <Copy size={15} /> Copy part {index + 1}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="variant-actions">
              {allowPublish && (tab === "LinkedIn" || tab === "Threads") && (
                <button
                  className="btn"
                  type="button"
                  disabled={unsafe || emptyParts || tooManyParts || publishing}
                  onClick={() => {
                    const saved = onSave({
                      platform: tab,
                      parts,
                      tags: requireTags,
                    });
                    setTabStatus(
                      saved
                        ? {
                            kind: "ok",
                            text: "Saved in this browser. Find it under Saved drafts.",
                          }
                        : {
                            kind: "error",
                            text: "Could not save the draft. Check browser storage or copy the text.",
                          },
                    );
                  }}
                >
                  Save on this device
                </button>
              )}
              {parts.length === 1 && (
                <button
                  type="button"
                  className="btn"
                  disabled={blocked}
                  onClick={() =>
                    copyText(parts[0], "Copied " + tabLabel(tab) + " text.")
                  }
                >
                  <Copy size={15} /> Copy text
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={blocked}
                onClick={openComposer}
              >
                <ExternalLink size={15} /> Open in {tabLabel(tab)}
                {isChain ? " (part 1)" : ""}
              </button>
              {canPublishNow && (
                <button
                  type="button"
                  className="btn dark"
                  disabled={publishing}
                  onClick={openConfirm}
                >
                  <Send size={15} /> Publish to {platformLabel}
                </button>
              )}
            </div>

            {allowPublish && (tab === "LinkedIn" || tab === "Threads") && (
              <p className="variant-hint">
                Saved drafts stay in this browser. They won’t appear in your{" "}
                {tab} account.
              </p>
            )}
            {isChain && (
              <p className="variant-hint">
                Open the first post, then paste the remaining parts as replies.
              </p>
            )}

            {blockingMessage && (
              <p className="variant-blocker" role="alert">
                <AlertTriangle size={15} aria-hidden="true" /> {blockingMessage}
              </p>
            )}

            <p
              className={
                "variant-status" +
                (activeStatus?.kind === "error" ? " is-error" : "")
              }
              role="status"
            >
              {activeStatus?.text || ""}
            </p>

            {tab === "LinkedIn" &&
              canPost &&
              linkedInStatus?.connected &&
              linkedInStatus.publishEnabled &&
              linkedInStatus.id &&
              parts.length === 1 && (
                <LinkedInPublish
                  key={JSON.stringify([linkedInText, linkedInStatus?.id])}
                  text={linkedInText}
                  status={linkedInStatus}
                  statusError={linkedInError}
                  onRefresh={onLinkedInRefresh}
                />
              )}
            {tab === "X" &&
              canPost &&
              xStatus?.connected &&
              xStatus.publishing &&
              xStatus.id &&
              parts.length === 1 && (
                <XPublish
                  key={JSON.stringify([xText, xStatus.id])}
                  text={xText}
                  status={xStatus}
                  statusError={xError}
                  onRefresh={onXRefresh}
                />
              )}

            {needsPublishTags && (
              <p className="variant-hint">
                Direct posting requires the hackathon tags. You can still copy
                this version or open the composer.
              </p>
            )}
            {!allowPublish && (
              <p className="variant-hint">
                Sample drafts stay in the sample. Copy a version to use it
                elsewhere.
              </p>
            )}
            {savedTabResult && (
              <PublishResultPanel
                result={savedTabResult}
                publishing={publishing}
                connected={connected}
                onDismiss={() =>
                  setResults((old) => ({ ...old, [tab]: undefined }))
                }
                onResume={() => resumePublish(savedTabResult)}
                onStorePrefill={() => storeRadarPrefill(savedTabResult)}
              />
            )}
          </div>
        </div>
      </div>
      {confirming && (
        <div
          className="confirm-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !inFlight.current)
              setConfirming(null);
          }}
        >
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
          >
            <h3 id="confirm-title">Publish to {confirming.label}?</h3>
            <p id="confirm-desc">
              This posts publicly right now from your connected account. The
              studio cannot edit or delete it afterwards.
            </p>
            <dl className="confirm-facts">
              <div>
                <dt>Platform</dt>
                <dd>
                  {confirming.label}
                  {confirming.parts.length > 1
                    ? " · " + confirming.parts.length + " connected posts"
                    : ""}
                </dd>
              </div>
              <div>
                <dt>Account</dt>
                <dd className="confirm-account">
                  <AccountAvatar
                    name={confirming.account.name}
                    avatar={confirming.account.avatar}
                    size={26}
                  />
                  <span>
                    {confirming.account.name}
                    {confirming.account.handle
                      ? " (@" +
                        confirming.account.handle.replace(/^@/, "") +
                        ")"
                      : ""}
                  </span>
                </dd>
              </div>
            </dl>

            <h4>Final text</h4>
            <ol className="confirm-parts">
              {confirming.parts.map((part, index) => {
                const m = measure(confirming.tab, part);
                return (
                  <li key={index}>
                    <small>
                      {confirming.parts.length > 1
                        ? "Part " +
                          (index + 1) +
                          " of " +
                          confirming.parts.length +
                          " · "
                        : ""}
                      {countLabel(m)}
                    </small>
                    <pre>{part}</pre>
                  </li>
                );
              })}
            </ol>

            {confirming.parts.length > 1 && (
              <p className="confirm-warning">
                {confirming.label} posts these in order as connected replies. If
                a later part fails, earlier parts stay published.
              </p>
            )}

            <div className="confirm-actions">
              <button
                type="button"
                className="btn"
                disabled={publishing}
                onClick={() => setConfirming(null)}
              >
                Cancel
              </button>
              <button
                ref={confirmButton}
                type="button"
                className="btn primary"
                disabled={publishing}
                aria-busy={publishing}
                onClick={() => {
                  if (confirming && !inFlight.current)
                    void runPublish(confirming);
                }}
              >
                {publishing
                  ? "Publishing…"
                  : confirming.parts.length > 1
                    ? "Publish " + confirming.parts.length + " posts"
                    : "Publish now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PublishResultPanel({
  result,
  publishing,
  connected,
  onDismiss,
  onResume,
  onStorePrefill,
}: {
  result: Result;
  publishing: boolean;
  connected: Account | null;
  onDismiss: () => void;
  onResume: () => void;
  onStorePrefill: () => void;
}) {
  if (result.ok) {
    const first = result.posted[0];
    const radarLink =
      first && safeUrl(first.url) ? (
        <Link href="/radar?log=1" className="btn dark" onClick={onStorePrefill}>
          Log in Ping Radar
        </Link>
      ) : null;
    return (
      <div className="publish-result is-success" role="status">
        <p className="publish-result-title">
          <Check size={17} aria-hidden="true" /> Published{" "}
          {result.posted.length === 1
            ? "1 post"
            : result.posted.length + " posts"}{" "}
          to {result.label}.
        </p>
        {result.posted.length > 0 && (
          <ul className="posted-links">
            {result.posted.map((part) => (
              <li key={part.index}>
                {safeUrl(part.url) ? (
                  <a href={part.url} target="_blank" rel="noreferrer">
                    {result.posted.length > 1
                      ? "View post " + (part.index + 1)
                      : "View post"}{" "}
                    ↗
                  </a>
                ) : (
                  <span>Post {part.index + 1} published</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {radarLink ? (
          <div className="publish-result-actions">
            {radarLink}
            <button type="button" className="link-button" onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        ) : (
          <p className="variant-hint">
            {result.label} did not return a post link. Open your profile to find
            the post.
          </p>
        )}
      </div>
    );
  }

  const postedLinks = result.posted.length > 0 && (
    <div>
      <p className="variant-hint">
        Already posted on {result.label} ({result.posted.length} of{" "}
        {result.parts.length}):
      </p>
      <ul className="posted-links">
        {result.posted.map((part) => (
          <li key={part.index}>
            {safeUrl(part.url) ? (
              <a href={part.url} target="_blank" rel="noreferrer">
                View post {part.index + 1} ↗
              </a>
            ) : (
              <span>Post {part.index + 1} published</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  if (result.unclear) {
    return (
      <div className="publish-result is-unclear" role="alert">
        <p className="publish-result-title">
          <AlertTriangle size={17} aria-hidden="true" /> Needs a manual check
        </p>
        <p>{result.error}</p>
        {typeof result.unclearAt === "number" && (
          <p className="variant-hint">
            Part {result.unclearAt + 1} could not be confirmed. Nothing is
            retried automatically.
          </p>
        )}
        {postedLinks}
        <div className="publish-result-actions">
          <button type="button" className="btn" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  if (result.partial && result.resumeToken) {
    const remaining = result.parts.length - result.posted.length;
    return (
      <div className="publish-result is-partial" role="alert">
        <p className="publish-result-title">
          <AlertTriangle size={17} aria-hidden="true" /> Stopped after{" "}
          {result.posted.length} of {result.parts.length} posts
        </p>
        <p>{result.error}</p>
        {postedLinks}
        <p className="variant-hint">
          Resuming sends only the remaining {remaining}{" "}
          {remaining === 1 ? "part" : "parts"}. The text must stay unchanged.
        </p>
        <div className="publish-result-actions">
          {connected ? (
            <button
              type="button"
              className="btn dark"
              disabled={publishing}
              onClick={onResume}
            >
              <RotateCcw size={15} />{" "}
              {publishing
                ? "Resuming…"
                : "Resume remaining " +
                  remaining +
                  (remaining === 1 ? " part" : " parts")}
            </button>
          ) : (
            <p className="variant-hint">
              Reconnect {result.label}, then resume.
            </p>
          )}
          <button type="button" className="link-button" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="publish-result is-error" role="alert">
      <p className="publish-result-title">
        <AlertTriangle size={17} aria-hidden="true" /> Not published to{" "}
        {result.label}
      </p>
      <p>{result.error}</p>
      {result.reconnect && (
        <p className="variant-hint">
          Reconnect {result.label}, then try again.
        </p>
      )}
      {postedLinks}
      <div className="publish-result-actions">
        <button type="button" className="btn" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    </div>
  );
}
