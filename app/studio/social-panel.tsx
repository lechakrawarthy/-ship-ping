"use client";

import type { AccountsResponse, SocialPlatform } from "../../lib/social/types";
import { AccountAvatar } from "./social-avatar";
import PlatformMark from "./PlatformMark";
import type { ReactNode } from "react";

export type SocialNotice = { kind: "ok" | "error"; text: string };

export function SocialPanel({
  accounts,
  notice,
  busyPlatform,
  onDisconnect,
  onDismissNotice,
  xCard,
  linkedinCard,
}: {
  accounts: AccountsResponse["accounts"] | null;
  notice: SocialNotice | null;
  busyPlatform: SocialPlatform | null;
  onDisconnect: (platform: SocialPlatform) => void | Promise<void>;
  onDismissNotice: () => void;
  xCard: ReactNode;
  linkedinCard: ReactNode;
}) {
  const threads = accounts?.threads;
  const account = threads?.account;
  const busy = busyPlatform === "threads";
  if (!notice && !linkedinCard && !xCard && !threads?.configured) return null;
  return (
    <section className="social-panel" aria-label="Publishing connections">
      {notice && (
        <p
          className={"social-notice is-" + notice.kind}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="link-button"
            onClick={onDismissNotice}
            aria-label="Dismiss social notice"
          >
            Dismiss
          </button>
        </p>
      )}

      <div className="social-grid">
        {linkedinCard}
        {xCard}
        {threads?.configured && (
          <div className="social-card" data-platform="threads">
            <div className="social-card-top">
              <strong className="social-card-brand">
                <PlatformMark platform="threads" /> Threads
              </strong>
              {account ? (
                <span className="chip online">Connected</span>
              ) : (
                <span className="chip">Not connected</span>
              )}
            </div>

            {account ? (
              <>
                <div className="social-account">
                  <AccountAvatar
                    name={account.name}
                    avatar={account.avatar}
                    size={36}
                  />
                  <div className="social-account-text">
                    <b>Connected as {account.name}</b>
                    <small>
                      {account.handle
                        ? "@" + account.handle.replace(/^@/, "")
                        : account.headline || "Connected"}
                    </small>
                  </div>
                </div>
                <div className="social-card-actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={busy}
                    onClick={() => void onDisconnect("threads")}
                  >
                    {busy ? "Disconnecting…" : "Disconnect Threads"}
                  </button>
                </div>
              </>
            ) : (
              <div className="social-card-actions">
                <a className="btn" href="/api/auth/threads/start">
                  Connect Threads
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
