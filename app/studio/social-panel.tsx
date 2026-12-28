"use client";
import { ShieldCheck } from "lucide-react";
import type { AccountsResponse, SocialPlatform } from "../../lib/social/types";
import { AccountAvatar } from "./social-avatar";
import PlatformMark from "./PlatformMark";
import { Fragment, type ReactNode } from "react";

const LABELS: Record<SocialPlatform, string> = {
  x: "x.com",
  linkedin: "LinkedIn",
  threads: "Threads",
};

const HELP: Record<SocialPlatform, string> = {
  x: "x.com OAuth 2.0 with PKCE. Scopes: tweet.read, tweet.write, users.read, offline.access.",
  linkedin:
    "LinkedIn OAuth 2.0. Scopes: openid, profile, w_member_social. Posts to your personal profile only.",
  threads:
    "Threads OAuth. Scopes: threads_basic, threads_content_publish. Reply chains also need threads_manage_replies on your app.",
};

const ORDER: SocialPlatform[] = ["x", "linkedin", "threads"];

export type SocialNotice = { kind: "ok" | "error"; text: string };

export function SocialPanel({
  accounts,
  accountsError,
  notice,
  busyPlatform,
  onDisconnect,
  onDismissNotice,
  xCard,
  linkedinCard,
}: {
  accounts: AccountsResponse["accounts"] | null;
  accountsError: boolean;
  notice: SocialNotice | null;
  busyPlatform: SocialPlatform | null;
  onDisconnect: (platform: SocialPlatform) => void | Promise<void>;
  onDismissNotice: () => void;
  xCard: ReactNode;
  linkedinCard: ReactNode;
}) {
  return (
    <section className="social-panel" aria-labelledby="social-title">
      <div className="social-panel-head">
        <h3 id="social-title">
          <ShieldCheck size={19} aria-hidden="true" /> Social accounts
        </h3>
        <p>
          Optional. Connect your own accounts to publish directly from a
          preview. Sessions are encrypted and kept in httpOnly cookies on this
          server; drafts and previews never need a connection. Disconnect at any
          time.
        </p>
      </div>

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
        {ORDER.map((id) => {
          if (id === "x") return <Fragment key={id}>{xCard}</Fragment>;
          if (id === "linkedin") return <Fragment key={id}>{linkedinCard}</Fragment>;
          const label = LABELS[id];
          const status = accounts?.[id];
          const account = status?.account ?? null;
          const configured = status?.configured === true;
          const busy = busyPlatform === id;
          return (
            <div className="social-card" key={id} data-platform={id}>
              <div className="social-card-top">
                <strong className="social-card-brand"><PlatformMark platform={id} /> {label}</strong>
                {account ? (
                  <span className="chip online">Connected</span>
                ) : accountsError && !status ? (
                  <span className="chip">Unavailable</span>
                ) : status ? (
                  <span className="chip">Not connected</span>
                ) : (
                  <span className="chip">Checking…</span>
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
                      onClick={() => void onDisconnect(id)}
                    >
                      {busy ? "Disconnecting…" : "Disconnect " + label}
                    </button>
                  </div>
                </>
              ) : accountsError && !status ? (
                <p className="social-card-note">
                  Could not check this server&apos;s configuration. Reload to
                  try again.
                </p>
              ) : !status ? (
                <p className="social-card-note">
                  Checking this server&apos;s configuration…
                </p>
              ) : configured ? (
                <>
                  <p className="social-card-note">{HELP[id]}</p>
                  <div className="social-card-actions">
                    <a className="btn" href={"/api/auth/" + id + "/start"}>
                      Connect {label}
                    </a>
                  </div>
                </>
              ) : (
                <p className="social-card-note">
                  Direct publishing isn&apos;t configured on this server. Copy
                  and composer buttons still work without an account.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <p className="social-foot">
        <small>
          Connecting opens the provider in this window and returns here. Nothing
          is posted until you review the confirmation dialog and press Publish.
        </small>
      </p>
    </section>
  );
}
