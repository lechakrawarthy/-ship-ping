"use client";

import { useEffect, useState } from "react";
import PlatformMark from "./PlatformMark";
import { AccountAvatar } from "./social-avatar";

export type XStatus = {
  configured?: boolean;
  missing?: string[];
  connected?: boolean;
  name?: string | null;
  id?: string | null;
  publishing?: boolean;
};

export type XDisplay = { name: string; handle: string };

export default function XConnect({
  status,
  statusError,
  onRefresh,
  onDisconnect,
  onDisconnected,
}: {
  status: XStatus | null;
  statusError: boolean;
  onRefresh: () => unknown;
  onDisconnect?: () => void;
  onDisconnected?: () => void;
}) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const result = query.get("x");
    if (result === "failed") {
      const reason = query.get("reason");
      setProblem(
        reason
          ? `x.com did not connect (${reason}).`
          : "x.com did not connect. Try again.",
      );
    }
    if (result) {
      query.delete("x");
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
      const res = await fetch("/api/auth/x/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("disconnect " + res.status);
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
      className="social-card x-connect"
      data-platform="x"
      aria-label="x.com account"
    >
      <div className="social-card-top">
        <strong className="social-card-brand">
          <PlatformMark platform="x" /> x.com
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
              name={(status.name || "x.com account").replace(/^@/, "")}
              size={36}
            />
            <div className="social-account-text">
              <b>Connected as {status.name || "x.com account"}</b>
              <small>
                {status.publishing
                  ? "Posting enabled"
                  : "Posting is not enabled for this account"}
              </small>
            </div>
          </div>
          <div className="social-card-actions">
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={disconnect}
            >
              {busy ? "Disconnecting…" : "Disconnect x.com"}
            </button>
          </div>
        </>
      ) : statusError && !status ? (
        <p className="social-card-note">
          Could not check the x.com connection. Reload the page to try again.
        </p>
      ) : !status ? (
        <p className="social-card-note">Checking x.com account…</p>
      ) : !status.configured ? (
        <p className="social-card-note">
          {status.missing?.length
            ? "x.com setup needed: " + status.missing.join(", ")
            : "x.com is not set up on this server. Draft, preview and copy still work without an account."}
        </p>
      ) : (
        <>
          <p className="social-card-note">
            Connect your own x.com account to post directly from the Studio.
            Your draft survives the sign-in redirect.
          </p>
          <div className="social-card-actions">
            <a className="btn" href="/api/auth/x/start">
              Connect x.com
            </a>
          </div>
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
