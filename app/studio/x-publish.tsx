"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Send } from "lucide-react";
import twitter from "twitter-text";
import { formatUsd, xCostEstimate } from "../../lib/social/pricing";
import { AccountAvatar } from "./social-avatar";
import type { XStatus } from "./x-connect";

type PublishResult =
  | { ok: true; url: string }
  | { ok: false; error: string; reconnect?: boolean; unclear?: boolean };

function safeUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : "";
}

export default function XPublish({
  text,
  status,
  statusError,
  onRefresh,
}: {
  text: string;
  status: XStatus | null;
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
        res = await fetch("/api/publish/x", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            account: status.id,
            confirm: true,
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

      if (res && res.ok) {
        setResult({
          ok: true,
          url: safeUrl(typeof data?.url === "string" ? data.url : ""),
        });
      } else if (res && data) {
        const reconnect = res.status === 401;
        setResult({
          ok: false,
          error:
            typeof data.error === "string" && data.error
              ? data.error
              : "x.com did not accept the post.",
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
            "Could not confirm whether x.com published anything. Check your x.com profile before trying again.",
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
      <div className="x-publish">
        <p className="variant-hint" role="alert">
          Could not check the x.com connection. Reload the page to try again.
        </p>
      </div>
    );

  if (!status) return null;

  const resultView = result && (
    <>
      {result.ok && (
        <div className="publish-result is-success" role="status">
          <p className="publish-result-title">
            <Check size={17} aria-hidden="true" /> Posted 1 post to x.com.
          </p>
          {result.url ? (
            <ul className="posted-links">
              <li>
                <a href={result.url} target="_blank" rel="noreferrer">
                  View post <span aria-hidden="true">↗</span>
                </a>
              </li>
            </ul>
          ) : (
            <p className="variant-hint">
              x.com did not return a post link. Open your x.com profile to find
              the post.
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
            Nothing is retried automatically. Check your x.com profile before
            posting again.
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
            <AlertTriangle size={17} aria-hidden="true" /> Not posted to x.com
          </p>
          <p>{result.error}</p>
          {result.reconnect && (
            <p className="variant-hint">
              Reconnect x.com above, then try again.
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
      <div className="x-publish">
        <p className="variant-hint">
          {status.missing?.length
            ? "x.com setup is incomplete on this server (" +
              status.missing.join(", ") +
              "). Copy or open the composer instead."
            : "x.com is not set up on this server. Copy or open the composer instead."}
        </p>
      </div>
    );

  if (!status.connected || !status.id)
    return (
      <div className="x-publish">
        <p className="variant-hint">
          Connect x.com above to post directly from here. Copy and open composer
          still work without connecting.
        </p>
        {resultView}
      </div>
    );

  if (status.publishing !== true)
    return (
      <div className="x-publish">
        <p className="variant-hint">
          Direct posting to x.com is turned off for this account on this server.
          Copy or open the composer instead.
        </p>
        {resultView}
      </div>
    );

  const accountName = status.name || "x.com account";
  const cost = xCostEstimate([text]);
  const valid = twitter.parseTweet(text).valid;

  return (
    <div className="x-publish">
      <div className="variant-actions">
        <button
          type="button"
          className="btn dark"
          disabled={publishing || !valid}
          onClick={() => setConfirming(true)}
        >
          <Send size={15} /> Post to x.com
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
            aria-labelledby="x-publish-title"
            aria-describedby="x-publish-desc"
          >
            <h3 id="x-publish-title">Post to x.com?</h3>
            <p id="x-publish-desc">
              This posts publicly right now from your connected account. The
              studio cannot edit or delete it afterwards.
            </p>
            <dl className="confirm-facts">
              <div>
                <dt>Platform</dt>
                <dd>x.com</dd>
              </div>
              <div>
                <dt>Account</dt>
                <dd className="confirm-account">
                  <AccountAvatar
                    name={accountName.replace(/^@+/, "")}
                    size={26}
                  />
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

            <p className="cost-note" data-testid="x-publish-cost">
              <strong>
                Estimated x.com API cost: {formatUsd(cost.total)}
              </strong>{" "}
              — billed to the site owner&apos;s x.com API plan.
            </p>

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
