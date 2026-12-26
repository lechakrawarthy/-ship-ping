"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Moon,
  Repeat2,
  Send,
  Share,
  Sun,
  ThumbsUp,
} from "lucide-react";

export type PreviewIdentity = {
  name: string;
  handle: string;
  avatar?: string;
  headline?: string;
};

type Theme = "light" | "dark";
const THEME_KEY = "ping-preview-theme-v1";

function usePreviewTheme() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") setTheme(saved);
    } catch {
      // Preview still works when storage is unavailable.
    }
  }, []);
  const change = (next: Theme) => {
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage failures.
    }
  };
  return [theme, change] as const;
}

function cleanName(value: string) {
  return value.trim() || "Your name";
}
function cleanHandle(value: string) {
  return value.trim().replace(/^@+/, "");
}
function safeAvatar(value: string | undefined) {
  const url = (value || "").trim();
  return /^https?:\/\//i.test(url) ? url : "";
}
function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "YN";
  return (
    parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

function Avatar({ identity }: { identity: PreviewIdentity }) {
  const [broken, setBroken] = useState(false);
  const src = safeAvatar(identity.avatar);
  useEffect(() => setBroken(false), [src]);
  if (src && !broken)
    return (
      <img
        className="pr-avatar"
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  return (
    <span className="pr-avatar pr-avatar-fallback" aria-hidden="true">
      {initials(cleanName(identity.name))}
    </span>
  );
}

const TOKEN = /(https?:\/\/[^\s]+|#[\p{L}\p{N}_]+|@[A-Za-z0-9_]+)/gu;

/** Render text with links, hashtags and mentions highlighted as plain spans. */
export function HighlightedText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const pattern = new RegExp(TOKEN.source, TOKEN.flags);
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const kind = /^https?:\/\//i.test(token)
      ? "pr-link"
      : token.startsWith("#")
        ? "pr-hashtag"
        : "pr-mention";
    nodes.push(
      <span className={kind} key={key++}>
        {token}
      </span>,
    );
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

function ActionRow({ platform }: { platform: "x" | "linkedin" | "threads" }) {
  const icons =
    platform === "x"
      ? [MessageCircle, Repeat2, Heart, Bookmark, Share]
      : platform === "linkedin"
        ? [ThumbsUp, MessageCircle, Repeat2, Send]
        : [Heart, MessageCircle, Repeat2, Send, MoreHorizontal];
  return (
    <div className="pr-actions" aria-hidden="true" data-inactive="true">
      {icons.map((Icon, i) => (
        <span className="pr-action" key={i}>
          <Icon size={17} strokeWidth={1.8} />
        </span>
      ))}
    </div>
  );
}

function PreviewShell({
  kind,
  label,
  theme,
  onTheme,
  children,
}: {
  kind: "x" | "linkedin" | "threads";
  label: string;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  children: ReactNode;
}) {
  return (
    <section
      className={"social-preview preview-" + kind}
      data-theme={theme}
      data-testid={kind + "-preview"}
      aria-label={label + " approximate preview"}
    >
      <div className="preview-top">
        <span className="approx-badge">Approximate preview</span>
        <div className="preview-theme" role="group" aria-label="Preview theme">
          <button
            type="button"
            aria-pressed={theme === "light"}
            onClick={() => onTheme("light")}
          >
            <Sun size={13} /> Light
          </button>
          <button
            type="button"
            aria-pressed={theme === "dark"}
            onClick={() => onTheme("dark")}
          >
            <Moon size={13} /> Dark
          </button>
        </div>
      </div>
      <div className="preview-canvas">{children}</div>
    </section>
  );
}

function ChainPost({
  identity,
  text,
  platform,
  rail,
  showLine,
  children,
}: {
  identity: PreviewIdentity;
  text: string;
  platform: "x" | "threads";
  rail: boolean;
  showLine?: boolean;
  children?: ReactNode;
}) {
  const name = cleanName(identity.name);
  const handle = "@" + (cleanHandle(identity.handle) || "yourhandle");
  return (
    <article className="pr-post">
      {rail && (
        <div className="pr-rail">
          <Avatar identity={identity} />
          {showLine && <span className="pr-line" />}
        </div>
      )}
      <div className="pr-content">
        <div className="pr-meta">
          <b className="pr-name">{name}</b>
          <span className="pr-handle">{handle}</span>
          <span className="pr-dot">·</span>
          <span className="pr-time">now</span>
        </div>
        <div className="pr-text">
          {text.trim() ? (
            <HighlightedText text={text} />
          ) : (
            <span className="pr-empty">Nothing to preview yet.</span>
          )}
        </div>
        {children}
        <ActionRow platform={platform} />
      </div>
    </article>
  );
}

export function XPreview({
  identity,
  parts,
}: {
  identity: PreviewIdentity;
  parts: string[];
}) {
  const [theme, changeTheme] = usePreviewTheme();
  const shown = parts.length ? parts : [""];
  const chain = shown.length > 1;
  return (
    <PreviewShell kind="x" label="X" theme={theme} onTheme={changeTheme}>
      <div
        className={chain ? "pr-chain" : ""}
        data-chain={chain ? "true" : "false"}
      >
        {shown.map((part, i) => (
          <ChainPost
            key={i}
            identity={identity}
            text={part}
            platform="x"
            rail
            showLine={chain && i < shown.length - 1}
          />
        ))}
      </div>
      {chain && (
        <p className="pr-chain-note">Connected thread · {shown.length} posts</p>
      )}
    </PreviewShell>
  );
}

export function ThreadsPreview({
  identity,
  parts,
}: {
  identity: PreviewIdentity;
  parts: string[];
}) {
  const [theme, changeTheme] = usePreviewTheme();
  const shown = parts.length ? parts : [""];
  const chain = shown.length > 1;
  return (
    <PreviewShell
      kind="threads"
      label="Threads"
      theme={theme}
      onTheme={changeTheme}
    >
      <div
        className={chain ? "pr-chain" : ""}
        data-chain={chain ? "true" : "false"}
      >
        {shown.map((part, i) => (
          <ChainPost
            key={i}
            identity={identity}
            text={part}
            platform="threads"
            rail
            showLine={chain && i < shown.length - 1}
          />
        ))}
      </div>
      {chain && (
        <p className="pr-chain-note">Connected chain · {shown.length} posts</p>
      )}
    </PreviewShell>
  );
}

const LINKEDIN_FOLD_AT = 210;

export function LinkedInPreview({
  identity,
  parts,
}: {
  identity: PreviewIdentity;
  parts: string[];
}) {
  const [theme, changeTheme] = usePreviewTheme();
  const text = parts.join("\n\n");
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [text]);
  const chars = Array.from(text);
  const canFold = chars.length > LINKEDIN_FOLD_AT;
  const folded = canFold && !expanded;
  const shown = folded
    ? chars
        .slice(0, LINKEDIN_FOLD_AT)
        .join("")
        .replace(/\s+\S*$/, "")
    : text;
  const name = cleanName(identity.name);
  const headline =
    (identity.headline || "").trim() ||
    (identity.handle || "").trim().replace(/^@+/, "") ||
    "LinkedIn member";
  return (
    <PreviewShell
      kind="linkedin"
      label="LinkedIn"
      theme={theme}
      onTheme={changeTheme}
    >
      <article className="pr-post pr-li-post">
        <div className="pr-rail">
          <Avatar identity={identity} />
        </div>
        <div className="pr-content">
          <div className="pr-li-head">
            <b className="pr-name">{name}</b>
            <span className="pr-li-headline">{headline}</span>
            <span className="pr-time">now</span>
          </div>
          <div className="pr-text pr-li-text">
            {shown.trim() ? (
              <HighlightedText text={shown} />
            ) : (
              <span className="pr-empty">Nothing to preview yet.</span>
            )}
            {folded && (
              <>
                {" "}
                <button
                  type="button"
                  className="pr-more"
                  onClick={() => setExpanded(true)}
                >
                  …more
                </button>
              </>
            )}
          </div>
          <ActionRow platform="linkedin" />
        </div>
      </article>
      {canFold && !folded && (
        <p className="pr-chain-note">
          LinkedIn shows “…more” after about three lines.
        </p>
      )}
    </PreviewShell>
  );
}
