"use client";
import { commits, recordedNote, recordedDraft, Recorded } from "./recorded";
import { ShareStory } from "./share-story";
import Markdown from "react-markdown";
import { provider } from "./provider";
import { Narrator } from "./narrator";
import { Variants } from "./variants";
import { SocialPanel, type SocialNotice } from "./social-panel";
import LinkedInConnect, {
  type LinkedInDisplay,
  type LinkedInStatus,
} from "./linkedin-connect";
import XConnect, { type XDisplay, type XStatus } from "./x-connect";
import type { AccountsResponse, SocialPlatform } from "../../lib/social/types";

import { useState, useEffect } from "react";
import {
  Copy,
  ArrowRight,
  GitBranch,
  SquarePen,
  Mic,
  Check,
} from "lucide-react";
import Link from "next/link";
import { languages, translateDraft, segments } from "../../lib/translation";
import {
  editions,
  revise,
  current,
  restore,
  type Target,
  type Editions,
} from "../../lib/editions";
import Recorder from "./recorder";
import { context, type Evidence } from "../../lib/evidence";
import { Change, format, secret, checkTags } from "../../lib/ping";
import { InterviewPanel } from "./interview-panel";
import { interview } from "../../lib/interview";
import { NoteImport } from "./screenshot";
import { Review } from "./review";
const sample =
  "I picked Post More Online even though I avoid social feeds. Today I wrote down the idea for [ship]ping. My first test will be a voice note in Tanglish and a GitHub commit. Can the draft keep the technical details and still sound like me?";
const first = {
  title: "prd,inital plan",
  sha: "c77df2b",
  url: "https://github.com/lechakrawarthy/-ship-ping/commit/c77df2b",
};
const SOCIAL_LABEL: Record<SocialPlatform, string> = {
  x: "x.com",
  linkedin: "LinkedIn",
  threads: "Threads",
};
function connectError(reason: string | null) {
  switch (reason) {
    case "config":
      return "Direct publishing is not configured on this server, so the connection could not start.";
    case "denied":
      return "The connection was cancelled or denied at the provider. Nothing changed.";
    case "state":
      return "The sign-in link expired or didn't match this browser. Try connecting again.";
    case "code":
      return "The provider didn't return an authorization code. Try connecting again.";
    case "exchange":
      return "Could not finish connecting. Check the app credentials and redirect URL, then try again.";
    case "profile":
      return "Connected, but your profile could not be read. Check the app's permissions, then try again.";
    case "cookie_size":
      return "The connection was too large to store in a secure cookie, so it was not saved.";
    case "rate_limited":
      return "Too many connection attempts. Wait a few minutes, then try again.";
    default:
      return "Could not connect that account. Try again.";
  }
}
export default function Studio({
  live: serverKey,
  recorded,
  demo,
}: {
  live: boolean;
  recorded: boolean;
  demo: boolean;
}) {
  const [key, connect] = useState("");
  const [preview, showPreview] = useState(false);
  const live = serverKey || !!key;
  const ai = provider(key);
  const [note, write] = useState(recorded ? recordedNote : demo ? sample : "");
  const [repo, changeRepo] = useState(demo ? "lechakrawarthy/-ship-ping" : "");
  const [changes, list] = useState<Change[]>(
    recorded ? commits : demo ? [first] : [],
  );
  const [chosen, choose] = useState<Change[]>(
    recorded ? commits : demo ? [first] : [],
  );
  const [details, inspect] = useState<
    Record<string, { files: Evidence; count: number }>
  >({});
  const [include, attach] = useState<string[]>([]);
  async function analyze(sha: string) {
    set("Inspecting");
    notify("Reading changed files…");
    try {
      const res = await fetch(
        "/api/changes?" + new URLSearchParams({ repo, sha }),
      );
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      inspect((old) => ({ ...old, [sha]: data }));
      notify("");
    } catch {
      notify("Could not load file details. Continue with the commit title.");
    } finally {
      set("");
    }
  }
  const [event, toggle] = useState(true);
  const [book, openBook] = useState(() =>
    editions(
      recorded ? recordedDraft : demo ? format(sample, [first], true) : "",
    ),
  );
  const draft = current(book);
  const edit = (text: string) => openBook(revise(book, text));
  const [backup, remember] = useState<Editions | null>(null);
  const previous = backup ? current(backup) : "";
  function replace(next: Editions) {
    remember(book);
    openBook(next);
  }
  const [busy, set] = useState("");
  const [message, say] = useState("");
  const [status, notify] = useState("");
  const [ready, start] = useState(false);
  const [editedPlatforms, setEditedPlatforms] = useState("");
  function canReplaceDraft() {
    if (!editedPlatforms) return true;
    return window.confirm(
      `Editing the main draft will discard your ${editedPlatforms} edits. Continue?`,
    );
  }
  const [accounts, setAccounts] = useState<AccountsResponse["accounts"] | null>(
    null,
  );
  const [accountsError, setAccountsError] = useState(false);
  const [socialNotice, setSocialNotice] = useState<SocialNotice | null>(null);
  const [disconnecting, setDisconnecting] = useState<SocialPlatform | null>(
    null,
  );
  async function loadAccounts(announce = false) {
    try {
      const res = await fetch("/api/social/accounts", { cache: "no-store" });
      if (!res.ok) throw Error("Could not read social accounts.");
      const data = (await res.json()) as AccountsResponse;
      if (!data || typeof data !== "object" || !data.accounts)
        throw Error("Unexpected social accounts response.");
      setAccounts(data.accounts);
      setAccountsError(false);
      return data.accounts;
    } catch {
      setAccounts(null);
      setAccountsError(true);
      if (announce)
        setSocialNotice({
          kind: "error",
          text: "Could not refresh social connections. Reload the page to try again.",
        });
      return null;
    }
  }
  const [linkedInStatus, setLinkedInStatus] = useState<LinkedInStatus | null>(
    null,
  );
  const [linkedInError, setLinkedInError] = useState(false);
  const linkedInDisplay: LinkedInDisplay | null =
    !demo && linkedInStatus?.connected && linkedInStatus.name
      ? {
          name: linkedInStatus.name,
          avatar: linkedInStatus.avatar || linkedInStatus.picture || undefined,
          headline: linkedInStatus.headline || undefined,
        }
      : null;
  async function loadLinkedInStatus() {
    if (demo) return;
    try {
      const res = await fetch("/api/auth/linkedin/status", {
        cache: "no-store",
      });
      if (!res.ok) throw Error("Could not read LinkedIn status.");
      const data = (await res.json()) as LinkedInStatus;
      if (!data || typeof data !== "object")
        throw Error("Unexpected LinkedIn status response.");
      setLinkedInStatus(data);
      setLinkedInError(false);
    } catch {
      setLinkedInError(true);
    }
  }
  const [xStatus, setXStatus] = useState<XStatus | null>(null);
  const [xError, setXError] = useState(false);
  const xHandle = (xStatus?.name || "").replace(/^@+/, "").trim();
  const xDisplay: XDisplay | null =
    !demo && xStatus?.connected && xHandle
      ? { name: xHandle, handle: xHandle }
      : null;
  async function loadXStatus() {
    if (demo) return;
    try {
      const res = await fetch("/api/auth/x/status", { cache: "no-store" });
      if (!res.ok) throw Error("Could not read x.com status.");
      const data = (await res.json()) as XStatus;
      if (!data || typeof data !== "object")
        throw Error("Unexpected x.com status response.");
      setXStatus(data);
      setXError(false);
    } catch {
      setXError(true);
    }
  }
  async function disconnectSocial(platform: SocialPlatform) {
    if (disconnecting) return;
    setDisconnecting(platform);
    try {
      const res = await fetch("/api/auth/" + platform + "/disconnect", {
        method: "POST",
      });
      if (!res.ok) throw Error("Disconnect failed.");
      setSocialNotice({
        kind: "ok",
        text: SOCIAL_LABEL[platform] + " disconnected on this browser.",
      });
      await loadAccounts(true);
    } catch {
      setSocialNotice({
        kind: "error",
        text: "Could not disconnect " + SOCIAL_LABEL[platform] + ". Try again.",
      });
    } finally {
      setDisconnecting(null);
    }
  }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all([loadAccounts(), loadLinkedInStatus(), loadXStatus()]);
      if (cancelled) return;
      try {
        const params = new URLSearchParams(window.location.search);
        const social = params.get("social");
        if (!social) return;
        const platform = params.get("platform");
        const name =
          platform === "x" || platform === "linkedin" || platform === "threads"
            ? SOCIAL_LABEL[platform]
            : "";
        if (social === "connected")
          setSocialNotice({
            kind: "ok",
            text:
              (name || "Social account") +
              " connected. You can publish from its preview tab.",
          });
        else if (social === "error")
          setSocialNotice({
            kind: "error",
            text: connectError(params.get("reason")),
          });
        // Drop the one-time OAuth result from the URL so reloads stay quiet.
        window.history.replaceState(null, "", window.location.pathname);
      } catch {
        // URL cleanup is best effort.
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on mount; the loaders read current state through closures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!demo)
      try {
        const saved = JSON.parse(
          sessionStorage.getItem("ping-v1") ??
            localStorage.getItem("ping-v1") ??
            "null",
        );
        if (
          saved &&
          typeof saved.draft === "string" &&
          typeof saved.note === "string" &&
          Array.isArray(saved.chosen) &&
          Array.isArray(saved.changes)
        ) {
          write(saved.note);
          openBook(restore(saved.book, saved.draft));
          toggle(saved.event);
          changeRepo(saved.repo);
          choose(saved.chosen);
          list(saved.changes);
          if (typeof saved.previous === "string" && saved.previous)
            remember(restore(saved.backup, saved.previous));
        }
      } catch {
        say("Could not restore local edits.");
      }
    start(true);
  }, [demo]);
  useEffect(() => {
    if (ready && !demo)
      try {
        if (secret(JSON.stringify({ book, note, backup, repo, chosen }))) {
          say(
            "Possible credential detected. Autosave paused. Remove it to resume.",
          );
          return;
        }
        sessionStorage.setItem(
          "ping-v1",
          JSON.stringify({
            note,
            draft,
            event,
            repo,
            chosen,
            changes,
            previous,
            book,
            backup,
          }),
        );
      } catch {
        say("Local storage unavailable. Copy before leaving.");
      }
  }, [
    note,
    draft,
    event,
    ready,
    demo,
    repo,
    chosen,
    changes,
    previous,
    book,
    backup,
  ]);
  async function load() {
    set("Fetching");
    notify("");
    try {
      const r = await fetch("/api/commits?repo=" + encodeURIComponent(repo));
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      list(data);
      choose([]);
      notify(
        data.length
          ? "Select only the changes you want included."
          : "No commits found.",
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Cannot load repository.");
    } finally {
      set("");
    }
  }
  async function create() {
    if (!canReplaceDraft()) return;
    if (
      savedLanguages.length &&
      !window.confirm(
        "Start a new draft? This replaces the current translations. You can restore the previous draft until the next action.",
      )
    )
      return;
    set("Drafting");
    say("");
    try {
      let text = note;
      if (live) {
        text = await ai.generate(
          note,
          chosen.map((c) =>
            context(
              c.title,
              include.includes(c.sha) ? details[c.sha]?.files : undefined,
            ),
          ),
        );
      }
      replace(editions(format(text, chosen, event)));
      say(
        live
          ? "Generated by Sarvam 105B. Review each claim."
          : "Formatted locally. No AI request made.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not generate draft.");
    } finally {
      set("");
    }
  }
  const issues = event ? checkTags(draft) : [];
  const evidence = [note, ...chosen.map((c) => c.title)].join("\n");
  const unsafe = secret(draft) || secret(note);
  const [language, selectLanguage] = useState<Target>("hi-IN");
  const original = book.english;
  const savedLanguages = Object.keys(book.copies) as Target[];
  function switchView(active: Target | null) {
    if (book.active !== active) {
      if (!canReplaceDraft()) return false;
      replace({ ...book, active });
    }
    if (active) selectLanguage(active);
    say("");
    return true;
  }
  async function translate() {
    const cached = book.copies[language];
    if (cached?.source === original) {
      if (switchView(language))
        say("Opened saved translation. No credits used.");
      return;
    }
    if (
      cached &&
      !window.confirm(
        "English has changed. Replace your saved " +
          languages[language] +
          " version? Cancel to keep it.",
      )
    )
      return;
    if (!canReplaceDraft()) return;
    set("Translating");
    say("");
    try {
      const text = await translateDraft(original, (input) =>
        ai.translate(input, language),
      );
      replace({
        ...book,
        active: language,
        copies: { ...book.copies, [language]: { text, source: original } },
      });
      say("Translated with Mayura. Check names and meaning before sharing.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Translation failed.");
    } finally {
      set("");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      say("Markdown copied. Nothing was published.");
    } catch {
      showPreview(false);
      const field = document.querySelector<HTMLTextAreaElement>("#draft");
      field?.select();
      say("Use Ctrl+C or Cmd+C to copy the selection.");
    }
  }
  return (
    <main className="wrap studio">
      <div className="studiohead">
        <div>
          <small>STUDIO / DEV COMMUNITY</small>
          <h2>
            Send a ping<span>.</span>
          </h2>
        </div>
        <Link href={demo ? "/studio" : "/studio?demo=1"}>
          {demo ? "Leave sample" : "Try sample"} →
        </Link>
      </div>
      <div className="connection">
        <div className="row">
          <span className={"chip " + (live ? "online" : "")}>
            {demo ? "Sample" : live ? "Sarvam enabled" : "Local mode"}
          </span>
          <p>
            {demo
              ? recorded
                ? "Recorded example. Inspect a claim, apply the edit and copy your draft. Nothing is saved."
                : "Try a sample draft. Changes here are temporary."
              : live
                ? "Your chosen inputs go to Sarvam. Drafts stay in this browser."
                : "Type or record for playback. Connect your own key for AI."}
          </p>
        </div>
        {!demo &&
          !serverKey &&
          (key ? (
            <button disabled={!!busy} onClick={() => connect("")}>
              Disconnect key
            </button>
          ) : (
            <details>
              <summary>Connect Sarvam</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const field = e.currentTarget.elements.namedItem(
                    "clientKey",
                  ) as HTMLInputElement;
                  connect(field.value.trim());
                  field.value = "";
                }}
              >
                <p>
                  Optional. Your key stays in memory on this page. Audio, text
                  and your key go directly to Sarvam when you use AI. Your
                  account is billed. Refresh to disconnect.
                </p>
                <div className="row">
                  <input
                    name="clientKey"
                    aria-label="Sarvam API key"
                    type="password"
                    required
                    autoComplete="off"
                    placeholder="Your Sarvam API key"
                  />
                  <button className="btn dark" disabled={!!busy}>
                    Connect
                  </button>
                </div>
              </form>
            </details>
          ))}
      </div>
      <SocialPanel
        accounts={accounts}
        accountsError={accountsError}
        notice={socialNotice}
        busyPlatform={disconnecting}
        onDisconnect={disconnectSocial}
        onDismissNotice={() => setSocialNotice(null)}
        xCard={
          !demo ? (
            <XConnect
              status={xStatus}
              statusError={xError}
              onRefresh={loadXStatus}
              onDisconnect={() => setSocialNotice(null)}
              onDisconnected={() =>
                setSocialNotice({
                  kind: "ok",
                  text: "x.com disconnected on this browser.",
                })
              }
            />
          ) : (
            <div className="social-card" data-platform="x">
              <strong>x.com</strong>
              <p>Sample account</p>
            </div>
          )
        }
        linkedinCard={
          !demo ? (
            <LinkedInConnect
              status={linkedInStatus}
              statusError={linkedInError}
              onRefresh={loadLinkedInStatus}
              onDisconnect={() => setSocialNotice(null)}
              onDisconnected={() =>
                setSocialNotice({
                  kind: "ok",
                  text: "LinkedIn disconnected on this browser.",
                })
              }
            />
          ) : (
            <div className="social-card" data-platform="linkedin">
              <strong>LinkedIn</strong>
              <p>Sample account</p>
            </div>
          )
        }
      />
      <div className="panels">
        <section className="panel">
          <h3>
            <Mic />
            1. Record or type an update
          </h3>
          <fieldset disabled={!!busy && busy !== "Audio"}>
            <Recorder
              transcribePart={ai.transcribe}
              live={live}
              append={(t) => write((n) => [n, t].filter(Boolean).join(" "))}
              lock={(b) => set(b ? "Audio" : "")}
            />
          </fieldset>
          <fieldset disabled={!!busy}>
            <textarea
              aria-label="Voice note or typed update"
              value={note}
              maxLength={3000}
              onChange={(e) => write(e.target.value)}
              placeholder="What did you ship? What surprised you?"
              rows={5}
            />
            {live && (
              <NoteImport
                read={ai.screenshot}
                space={3000 - note.length - (note ? 1 : 0)}
                append={(s) => write((n) => [n, s].filter(Boolean).join("\n"))}
              />
            )}
            <InterviewPanel
              space={3000 - note.length - (note ? 1 : 0)}
              append={(s) => write((n) => [n, s].filter(Boolean).join("\n"))}
            />
            <NoteImport
              interview
              read={interview}
              space={3000 - note.length - (note ? 1 : 0)}
              append={(s) => write((n) => [n, s].filter(Boolean).join("\n"))}
            />
            <h3>
              <GitBranch />
              2. Pick commits (optional)
            </h3>
            <div className="row">
              <input
                aria-label="Public GitHub repository"
                placeholder="owner/repository (optional)"
                value={repo}
                onChange={(e) => {
                  changeRepo(e.target.value);
                  inspect({});
                  attach([]);
                  list([]);
                  choose([]);
                  notify("");
                }}
              />
              <button className="btn" disabled={!repo.trim()} onClick={load}>
                {busy === "Fetching" ? "Loading…" : "Fetch"}
              </button>
            </div>
            <p role="status">{status}</p>
            <div className="commits">
              {changes.map((c) => (
                <div className="row" key={c.sha}>
                  <label>
                    <input
                      type="checkbox"
                      checked={chosen.some((v) => v.sha === c.sha)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...chosen, c]
                            : chosen.filter((v) => v.sha !== c.sha),
                        )
                      }
                    />
                    {c.title}
                  </label>
                  <a target="_blank" rel="noreferrer" href={c.url}>
                    {c.sha.slice(0, 7)}
                  </a>
                </div>
              ))}
            </div>
            {chosen
              .filter((c) => c.sha.length === 40)
              .map((c) => (
                <div className="evidence" key={c.sha}>
                  {details[c.sha] ? (
                    <details open>
                      <summary>
                        {c.sha.slice(0, 7)} · {details[c.sha].files.length} of{" "}
                        {details[c.sha].count} files
                      </summary>
                      {details[c.sha].files.map((f, i) => (
                        <p key={i}>
                          {f.status} {f.path} +{f.added} −{f.removed}{" "}
                          {f.symbols.join(", ")}
                        </p>
                      ))}
                      <label>
                        <input
                          type="checkbox"
                          checked={include.includes(c.sha)}
                          onChange={(e) =>
                            attach(
                              e.target.checked
                                ? [...include, c.sha]
                                : include.filter((id) => id !== c.sha),
                            )
                          }
                        />
                        Include file and symbol names in AI context
                      </label>
                    </details>
                  ) : (
                    <button onClick={() => analyze(c.sha)}>
                      Inspect changes · {c.sha.slice(0, 7)}
                    </button>
                  )}
                </div>
              ))}
            <label>
              <input
                type="checkbox"
                checked={event}
                onChange={(e) => toggle(e.target.checked)}
              />
              Sarvam hackathon tags
            </label>
            <button
              className="btn primary full"
              disabled={!note.trim() || secret(note) || note.length > 3000}
              onClick={create}
            >
              {busy === "Drafting"
                ? "Drafting…"
                : live
                  ? "Generate with Sarvam 105B"
                  : "Format draft"}{" "}
              <ArrowRight size={18} />
            </button>
          </fieldset>
        </section>
        <section className="panel editor">
          <h3>
            <SquarePen />
            3. Review and copy
          </h3>
          <button type="button" className="btn" onClick={()=>{
 const tools=document.querySelector<HTMLDetailsElement>("#draft-tools-slot details")
 if(!tools)return
 tools.open=true
 tools.scrollIntoView({block:"start"});
 (tools.querySelector<HTMLElement>("#draft")??tools.querySelector("summary"))?.focus({preventScroll:true})
}}>Edit, translate and copy ↓</button>
          <Variants
            text={draft}
            accounts={accounts}
            linkedInDisplay={linkedInDisplay}
            accountsError={accountsError}
            linkedInStatus={linkedInStatus}
            linkedInError={linkedInError}
            onLinkedInRefresh={loadLinkedInStatus}
            xDisplay={xDisplay}
            xStatus={xStatus}
            xError={xError}
            onXRefresh={loadXStatus}
            allowPublish={!demo}
            onAccountsChanged={() => loadAccounts(true)}
            onPlatformEditsChange={setEditedPlatforms}
            markdown={
              <>
                <div className="row switch">
                  <button
                    aria-pressed={!preview}
                    onClick={() => showPreview(false)}
                  >
                    Edit
                  </button>
                  <button
                    aria-pressed={preview}
                    onClick={() => showPreview(true)}
                  >
                    Rendered preview
                  </button>
                  <small>{draft.length} chars</small>
                </div>
                {preview ? (
                  <div className="rendered">
                    {draft ? (
                      <Markdown
                        skipHtml
                        components={{
                          img: () => null,
                          a: ({ href, children }) =>
                            href?.startsWith("https://") ? (
                              <a href={href} target="_blank" rel="noreferrer">
                                {children}
                              </a>
                            ) : (
                              <span>{children}</span>
                            ),
                        }}
                      >
                        {draft}
                      </Markdown>
                    ) : (
                      <p>
                        Generate a draft or write in Markdown to preview it.
                      </p>
                    )}
                  </div>
                ) : (
                  <textarea
                    disabled={!!busy}
                    id="draft"
                    aria-label="Draft"
                    placeholder="Your editable post will appear here."
                    value={draft}
                    onChange={(e) => {
                      if (!canReplaceDraft()) return;
                      edit(e.target.value);
                      say("");
                    }}
                  />
                )}
                {(live || savedLanguages.length > 0) && (
                  <fieldset disabled={!!busy} className="translation">
                    {savedLanguages.length > 0 && (
                      <>
                        <div className="edition-tabs">
                          <strong>
                            Editing{" "}
                            {book.active ? languages[book.active] : "English"}
                          </strong>
                          {book.active && (
                            <button onClick={() => switchView(null)}>
                              Restore English
                            </button>
                          )}
                          {savedLanguages
                            .filter((id) => id !== book.active)
                            .map((id) => (
                              <button
                                key={id}
                                aria-label={"Open " + languages[id]}
                                onClick={() => switchView(id)}
                              >
                                {languages[id]}
                                {book.copies[id]?.source !== original
                                  ? " *"
                                  : ""}
                              </button>
                            ))}
                        </div>
                        {book.active &&
                          book.copies[book.active]?.source !== original && (
                            <p role="alert">
                              English has changed. This saved translation uses
                              an earlier draft.
                            </p>
                          )}
                        {!live && (
                          <p>Connect Sarvam to create new translations.</p>
                        )}
                      </>
                    )}
                    {live && (
                      <>
                        <div className="row">
                          <select
                            aria-label="Translate English to"
                            value={language}
                            onChange={(e) =>
                              selectLanguage(e.target.value as Target)
                            }
                          >
                            {Object.entries(languages).map(([id, name]) => (
                              <option key={id} value={id}>
                                {name}
                              </option>
                            ))}
                          </select>
                          <button
                            className="btn"
                            disabled={
                              !original.trim() || secret(original) || unsafe
                            }
                            onClick={translate}
                          >
                            {busy === "Translating"
                              ? "Translating…"
                              : "Translate"}
                          </button>
                        </div>
                        <p>
                          English →{" "}
                          {languages[language as keyof typeof languages]} ·
                          Mayura ·{" "}
                          {segments(original).filter((p) => p.translate).length}{" "}
                          passages · Up to 8 passages of 1,000 characters.
                          Always translated from English.
                        </p>
                      </>
                    )}
                    {book.active && (
                      <details>
                        <summary>Compare with original</summary>
                        <p style={{ whiteSpace: "pre-wrap" }}>{original}</p>
                      </details>
                    )}
                  </fieldset>
                )}
                {recorded && (
                  <fieldset disabled={!!busy}>
                    <Recorded
                      valid={
                        draft === recordedDraft &&
                        note === recordedNote &&
                        event &&
                        JSON.stringify(chosen) === JSON.stringify(commits)
                      }
                      apply={(s) => {
                        if (canReplaceDraft()) replace(editions(s));
                      }}
                      reset={() => {
                        if (!canReplaceDraft()) return;
                        write(recordedNote);
                        choose(commits);
                        list(commits);
                        changeRepo("lechakrawarthy/-ship-ping");
                        toggle(true);
                        replace(editions(recordedDraft));
                      }}
                    />
                  </fieldset>
                )}
                {live && draft.trim() && evidence.trim() && !unsafe && (
                  <Review
                    key={JSON.stringify([draft, evidence])}
                    draft={draft}
                    source={evidence}
                    disabled={!!busy}
                    check={ai.check}
                    apply={(s) => {
                      if (canReplaceDraft()) replace(revise(book, s));
                    }}
                  />
                )}
                {live && draft && !unsafe && (
                  <Narrator key={draft} text={draft} speak={ai.narrate} />
                )}
                {chosen.length > 0 && draft.trim() && !unsafe && (
                  <ShareStory
                    key={JSON.stringify([draft, chosen])}
                    chosen={chosen}
                    draft={draft}
                  />
                )}
                {unsafe ? (
                  <p role="alert">
                    Remove possible credentials from your note or draft.
                  </p>
                ) : draft && event ? (
                  <p>
                    {issues.length ? (
                      "Include exactly once: " + issues.join(" ")
                    ) : (
                      <>
                        <Check size={15} /> All event tags present
                      </>
                    )}
                  </p>
                ) : null}
                <div className="row">
                  <button
                    className="btn dark"
                    onClick={copy}
                    disabled={
                      !!busy || unsafe || !draft.trim() || !!issues.length
                    }
                  >
                    <Copy size={17} /> Copy Markdown
                  </button>
                  {backup && previous && (
                    <button
                      disabled={!!busy}
                      onClick={() => {
                        if (!canReplaceDraft()) return;
                        replace(backup);
                        say("Restored previous version.");
                      }}
                    >
                      Restore previous
                    </button>
                  )}
                </div>
                <p role="status">{message}</p>
                {!demo && (
                  <button
                    disabled={!!busy}
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Clear your note, drafts, translations and selected commits on this device? Your Radar journal stays intact.",
                        )
                      )
                        return;
                      try {
                        sessionStorage.removeItem("ping-v1");
                        localStorage.removeItem("ping-v1");
                        location.reload();
                      } catch {
                        say(
                          "Storage unavailable. Clear site data in your browser.",
                        );
                      }
                    }}
                  >
                    Clear Studio data
                  </button>
                )}
                <Link
                  href={draft && !demo && !unsafe ? "/radar?draft=1" : "/radar"}
                >
                  Ping Radar · Log a published post →
                </Link>
                <a href="https://dev.to/new" target="_blank" rel="noreferrer">
                  Open DEV editor ↗
                </a>
              </>
            }
          />
        </section>
      </div>
      <div id="draft-tools-slot" />
    </main>
  );
}
