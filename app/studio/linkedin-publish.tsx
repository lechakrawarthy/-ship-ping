"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Send } from "lucide-react";
import type { PostedPart } from "../../lib/social/types";
import { AccountAvatar } from "./social-avatar";
import type { LinkedInStatus } from "./linkedin-connect";

type PublishResult =
  | { ok: true; posted: PostedPart[] }
  | { ok: false; error: string; reconnect?: boolean; unclear?: boolean };

function safeUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : "";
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

export default function LinkedInPublish({
  text,
  status,
  statusError,
  onRefresh,
}: {
  text: string;
  status: LinkedInStatus | null;
  statusError: boolean;
  onRefresh: () => unknown;
}) {
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState<PublishResult | null>(null);
  const inFlight = useRef(false);
  const confirmButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirming) return;
    const previous = document.activeElement as HTMLElement | null;
    confirmButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !inFlight.current) setConfirming(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [confirming]);

  async function publishNow() {
    if (inFlight.current || !status?.id) return;
    inFlight.current = true;
    setPublishing(true);
    let res: Response | null = null;
    let data: Record<string, unknown> | null = null;
    try {
      try {
        res = await fetch("/api/publish/linkedin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, confirm: true, account: status.id }),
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

      if (res && res.ok && data?.ok === true) {
        setResult({ ok: true, posted: postedFrom(data.posted) });
      } else if (res && data) {
        const reconnect = data.reconnect === true || res.status === 401;
        setResult({
          ok: false,
          error:
            typeof data.error === "string" && data.error
              ? data.error
              : "LinkedIn did not accept the post.",
          reconnect,
          unclear: data.unclear === true,
        });
        if (reconnect) void onRefresh();
      } else {
        // No readable answer from the server: the post may exist, so never
        // retry automatically.
        setResult({
          ok: false,
          unclear: true,
          error:
            "Could not confirm whether LinkedIn published anything. Check your LinkedIn profile before trying again.",
        });
      }
      setConfirming(false);
    } finally {
      inFlight.current = false;
      setPublishing(false);
    }
  }

  if (statusError)
    return (
      <div className="linkedin-publish">
        <p className="variant-hint" role="alert">
          Could not check the LinkedIn connection. Reload the page to try again.
        </p>
      </div>
    );

  if (!status) return null;

  const resultView = result && (
    <>
      {result.ok && (
        <div className="publish-result is-success" role="status">
          <p className="publish-result-title">
            <Check size={17} aria-hidden="true" /> Posted{" "}
            {result.posted.length === 1
              ? "1 post"
              : result.posted.length + " posts"}{" "}
            to LinkedIn.
          </p>
          {safeUrl(result.posted[0]?.url ?? "") ? (
            <ul className="posted-links">
              <li>
                <a
                  href={safeUrl(result.posted[0].url)}
                  target="_blank"
                  rel="noreferrer"
                >
                  View post <span aria-hidden="true">↗</span>
                </a>
              </li>
            </ul>
          ) : (
            <p className="variant-hint">
              LinkedIn did not return a post link. Open your LinkedIn profile to
              find the post.
            </p>
          )}
          <div className="publish-result-actions">
            <button
              type="button"
              className="link-button"
              onClick={() => setResult(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!result.ok && result.unclear && (
        <div className="publish-result is-unclear" role="alert">
          <p className="publish-result-title">
            <AlertTriangle size={17} aria-hidden="true" /> Needs a manual check
          </p>
          <p>{result.error}</p>
          <p className="variant-hint">
            Nothing is retried automatically. Check your LinkedIn profile
            before posting again.
          </p>
          <div className="publish-result-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setResult(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!result.ok && !result.unclear && (
        <div className="publish-result is-error" role="alert">
          <p className="publish-result-title">
            <AlertTriangle size={17} aria-hidden="true" /> Not posted to
            LinkedIn
          </p>
          <p>{result.error}</p>
          {result.reconnect && (
            <p className="variant-hint">
              Reconnect LinkedIn above, then try again.
            </p>
          )}
          <div className="publish-result-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setResult(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (!status.configured)
    return (
      <div className="linkedin-publish">
        <p className="variant-hint">
          LinkedIn is not set up on this server. Copy or open the composer
          instead.
        </p>
      </div>
    );

  if (status.publishEnabled === false)
    return (
      <div className="linkedin-publish">
        <p className="variant-hint">
          Direct posting to LinkedIn is turned off on this server. Copy or open
          the composer instead.
        </p>
      </div>
    );

  if (!status.connected || !status.id)
    return (
      <div className="linkedin-publish">
        <p className="variant-hint">
          Connect LinkedIn above to post directly from here. Copy and open
          composer still work without connecting.
        </p>
        {resultView}
      </div>
    );

  const accountName = status.name || "LinkedIn member";
  const avatar = status.avatar || status.picture || undefined;

  return (
    <div className="linkedin-publish">
      <div className="variant-actions">
        <button
          type="button"
          className="btn dark"
          disabled={publishing}
          onClick={() => setConfirming(true)}
        >
          <Send size={15} /> Post to LinkedIn
        </button>
      </div>

      {resultView}

      {confirming && (
        <div
          className="confirm-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !inFlight.current)
              setConfirming(false);
          }}
        >
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="linkedin-publish-title"
            aria-describedby="linkedin-publish-desc"
          >
            <h3 id="linkedin-publish-title">Post to LinkedIn?</h3>
            <p id="linkedin-publish-desc">
              This posts publicly right now from your connected account. The
              studio cannot edit or delete it afterwards.
            </p>
            <dl className="confirm-facts">
              <div>
                <dt>Platform</dt>
                <dd>LinkedIn</dd>
              </div>
              <div>
                <dt>Account</dt>
                <dd className="confirm-account">
                  <AccountAvatar name={accountName} avatar={avatar} size={26} />
                  <span>{accountName}</span>
                </dd>
              </div>
            </dl>

            <h4>Final text</h4>
            <ol className="confirm-parts">
              <li>
                <pre>{text}</pre>
              </li>
            </ol>

            <div className="confirm-actions">
              <button
                type="button"
                className="btn"
                disabled={publishing}
                onClick={() => setConfirming(false)}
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
                  if (!inFlight.current) void publishNow();
                }}
              >
                {publishing ? "Posting…" : "Post now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
