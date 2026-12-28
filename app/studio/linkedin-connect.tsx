"use client";

import { useEffect, useState } from "react";
import PlatformMark from "./PlatformMark";
import { AccountAvatar } from "./social-avatar";

export type LinkedInStatus = {
  configured?: boolean;
  missing?: string[];
  connected?: boolean;
  id?: string | null;
  publishEnabled?: boolean;
  name?: string | null;
  avatar?: string | null;
  picture?: string | null;
  headline?: string | null;
};

export type LinkedInDisplay = { name: string; avatar?: string; headline?: string };

export default function LinkedInConnect({
  status,
  statusError,
  onRefresh,
  onDisconnect,
  onDisconnected,
}: {
  status: LinkedInStatus | null;
  statusError: boolean;
  onRefresh: () => unknown;
  onDisconnect?: () => void;
  onDisconnected?: () => void;
}) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const result = query.get("linkedin");
    if (result === "failed") {
      const reason = query.get("reason");
      setProblem(
        reason
          ? `LinkedIn did not connect (${reason}).`
          : "LinkedIn did not connect. Try again.",
      );
    }
    if (result) {
      query.delete("linkedin");
      query.delete("reason");
      const rest = query.toString();
      window.history.replaceState(
        null,
        "",
        window.location.pathname + (rest ? "?" + rest : ""),
      );
    }
  }, []);

  async function disconnect() {
    if (busy) return;
    setBusy(true);
    setProblem("");
    onDisconnect?.();
    try {
      const res = await fetch("/api/auth/linkedin/disconnect", {
        method: "POST",
      });
      if (!res.ok)
        throw new Error("disconnect " + res.status);
      await onRefresh();
      onDisconnected?.();
    } catch {
      setProblem(
        "Could not disconnect. Open this page on the registered address.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="social-card"
      data-platform="linkedin"
      aria-label="LinkedIn account"
    >
      <div className="social-card-top">
        <strong className="social-card-brand">
          <PlatformMark platform="linkedin" /> LinkedIn
        </strong>
        <span className={"chip" + (status?.connected ? " online" : "")}>
          {!status
            ? statusError
              ? "Unavailable"
              : "Checking…"
            : status.connected
              ? "Connected"
              : "Not connected"}
        </span>
      </div>
      {status?.connected ? (
        <>
          <div className="social-account">
            <AccountAvatar
              name={status.name || "LinkedIn"}
              avatar={status.avatar || status.picture || undefined}
              size={36}
            />
            <div className="social-account-text">
              <b>Connected as {status.name || "LinkedIn member"}</b>
              {status.headline && <small>{status.headline}</small>}
            </div>
          </div>
          <div className="social-card-actions">
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={disconnect}
            >
              {busy ? "Disconnecting…" : "Disconnect LinkedIn"}
            </button>
          </div>
        </>
      ) : statusError && !status ? (
        <p className="social-card-note">
          Could not check the LinkedIn connection. Reload the page to try again.
        </p>
      ) : !status ? (
        <p className="social-card-note">Checking LinkedIn account…</p>
      ) : !status.configured ? (
        <p className="social-card-note">
          LinkedIn is not set up on this server. Draft, preview and copy still
          work without an account.
        </p>
      ) : (
        <>
          <p className="social-card-note">
            Connect your own LinkedIn account to post directly from the Studio.
            Your draft stays in this browser when you return.
          </p>
          <div className="social-card-actions">
            <a className="btn" href="/api/auth/linkedin/start">
              Connect LinkedIn
            </a>
          </div>
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
