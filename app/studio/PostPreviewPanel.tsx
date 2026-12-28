"use client";

import { useEffect, useRef, useState } from "react";
import {
  BarChart2,
  Bookmark,
  Heart,
  MessageCircle,
  Monitor,
  Repeat2,
  Send,
  Smartphone,
  ThumbsUp,
} from "lucide-react";
import s from "./PostPreviewPanel.module.css";
import SocialFrame from "./SocialFrame";

export type PreviewAuthor = {
  name: string;
  handle: string; // without @
  headline: string; // LinkedIn only
  avatar?: string; // image URL or data: URI
};

type Props = {
  platform: "x" | "linkedin" | "threads";
  /** One string per post. Pass several for an X thread. */
  posts: string[];
  author: PreviewAuthor;
  connected?: boolean;
};

type Theme = "light" | "dark";
type Device = "desktop" | "phone";

const themes: Theme[] = ["light", "dark"];
const themeLabels: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
};

const TOKEN = /(https?:\/\/[^\s]+|(?<![\p{L}\p{N}_])[#@][\p{L}\p{M}\p{N}_]+)/gu;

/** Highlights links, hashtags and mentions. Renders text only, never HTML. */
function Rich({ text, shortLinks }: { text: string; shortLinks: boolean }) {
  return (
    <>
      {text.split(TOKEN).map((part, i) => {
        if (i % 2 === 0) return part;
        let label = part;
        if (shortLinks && part.startsWith("http")) {
          const bare = part.replace(/^https?:\/\/(www\.)?/, "");
          label = bare.length > 26 ? bare.slice(0, 26) + "…" : bare;
        }
        return (
          <span key={i} className={s.link}>
            {label}
          </span>
        );
      })}
    </>
  );
}

function Avatar({ author, small }: { author: PreviewAuthor; small?: boolean }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [author.avatar]);
  const cls = small ? `${s.avatar} ${s.avatarSmall}` : s.avatar;
  return author.avatar && !broken ? (
    <img className={cls} src={author.avatar} alt="" onError={() => setBroken(true)} />
  ) : (
    <span className={cls} aria-hidden="true">
      {(author.name.trim()[0] ?? "Y").toUpperCase()}
    </span>
  );
}

function DeviceButtons({
  device,
  setDevice,
}: {
  device: Device;
  setDevice: (device: Device) => void;
}) {
  return (
    <div className={s.group} role="group" aria-label="Screen size">
      <button
        type="button"
        aria-pressed={device === "desktop"}
        onClick={() => setDevice("desktop")}
      >
        <Monitor size={14} aria-hidden="true" />
        Desktop
      </button>
      <button
        type="button"
        aria-pressed={device === "phone"}
        onClick={() => setDevice("phone")}
      >
        <Smartphone size={14} aria-hidden="true" />
        Mobile
      </button>
    </div>
  );
}

function ThemeButtons({
  theme,
  setTheme,
}: {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}) {
  return (
    <div className={s.group} role="group" aria-label="Preview colors">
      {themes.map((t) => (
        <button
          type="button"
          key={t}
          aria-pressed={theme === t}
          onClick={() => setTheme(t)}
        >
          {themeLabels[t]}
        </button>
      ))}
    </div>
  );
}

function XPost({
  text,
  author,
  last,
}: {
  text: string;
  author: PreviewAuthor;
  last: boolean;
}) {
  return (
    <article className={s.xPost}>
      <div className={s.rail}>
        <Avatar author={author} />
        {!last && <span className={s.line} />}
      </div>
      <div className={s.body}>
        <div className={s.meta}>
          <strong>{author.name || "Your name"}</strong>
          <span>@{author.handle || "handle"} · now</span>
        </div>
        <p className={s.text}>
          <Rich text={text} shortLinks={false} />
        </p>
        <div className={s.actions} aria-hidden="true">
          <MessageCircle />
          <Repeat2 />
          <Heart />
          <BarChart2 />
          <Bookmark />
        </div>
      </div>
    </article>
  );
}

function XPosts({ posts, author }: Pick<Props, "posts" | "author">) {
  const list = posts.length ? posts : [""];
  return <div className={s.timeline}>
    {list.map((text, index) => (
      <XPost key={index} text={text} author={author} last={index === list.length - 1} />
    ))}
  </div>;
}

function LinkedInPost({
  text,
  author,
}: {
  text: string;
  author: PreviewAuthor;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [folds, setFolds] = useState(false);

  useEffect(() => setOpen(false), [text]);
  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    // Measure the real layout, so the fold follows the desktop or phone width.
    const check = () => setFolds(el.scrollHeight > el.clientHeight + 1);
    check();
    const watcher = new ResizeObserver(check);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [text, open]);

  return (
    <article className={s.liPost}>
      <header className={s.liHead}>
        <Avatar author={author} />
        <div>
          <strong>{author.name || "Your name"}</strong>
          <span>{author.headline || "Your headline"}</span>
          <span>now</span>
        </div>
      </header>
      <div className={s.foldArea}>
        <p ref={ref} className={open ? s.text : `${s.text} ${s.clamp}`}>
          <Rich text={text} shortLinks={false} />
        </p>
        {folds && !open && (
          <button type="button" className={s.more} onClick={() => setOpen(true)}>
            …more
          </button>
        )}
      </div>
      <div className={s.liActions} aria-hidden="true">
        <span>
          <ThumbsUp />
          Like
        </span>
        <span>
          <MessageCircle />
          Comment
        </span>
        <span>
          <Repeat2 />
          Repost
        </span>
        <span>
          <Send />
          Send
        </span>
      </div>
    </article>
  );
}

function ThreadsPosts({ posts, author }: Pick<Props, "posts" | "author">) {
  const list = posts.length ? posts : [""];
  return (
    <div className={s.threadsColumn}>
      {list.map((text, i) => (
        <article className={s.xPost} key={i} data-testid="threads-post">
          <div className={s.rail}>
            <Avatar author={author} />
            {i < list.length - 1 && <span className={s.line} />}
          </div>
          <div className={s.body}>
            <div className={s.meta} data-testid="threads-handle">
              <strong>{author.handle || "yourhandle"}</strong><span>· now</span>
            </div>
            <p className={s.text}><Rich text={text} shortLinks={false} /></p>
            <div className={s.actions} aria-hidden="true" data-testid="threads-actions">
              <Heart /><MessageCircle /><Repeat2 /><Send />
            </div>
          </div>
        </article>
      ))}
      {list.length > 1 && <p className={s.settingsNote} data-testid="threads-chain-note">Connected chain · {list.length} posts</p>}
    </div>
  );
}

export default function PostPreviewPanel({ platform, posts, author, connected = false }: Props) {
  const [device, setDevice] = useState<Device>("desktop");
  const [theme, setTheme] = useState<Theme>("light");
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (connected) setTheme(platform === "linkedin" ? "light" : "dark");
  }, [connected, platform]);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (expanded && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [expanded]);
  const label = platform === "linkedin" ? "LinkedIn" : platform === "threads" ? "Threads" : "x.com";
  const themeClass = platform === "linkedin" ? s.liPanel : platform === "threads" ? s.threadsPanel : s.xPanel;
  const canvas = (
    <SocialFrame platform={platform} author={author} mobile={device === "phone"} parts={posts.length}>
      {platform === "linkedin" ? <LinkedInPost text={posts[0] ?? ""} author={author} />
        : platform === "threads" ? <ThreadsPosts posts={posts} author={author} />
        : <XPosts posts={posts} author={author} />}
    </SocialFrame>
  );
  return (
    <section className={s.panel + " " + themeClass} data-theme={theme}
      data-device={device} aria-label={label + " preview"}>
      <div className={s.liBar}>
        <span className={s.approx}>Approximate {label} preview{connected && <span className={s.connected}> · Connected</span>}</span>
        <div className={s.liControls}>
          <DeviceButtons device={device} setDevice={setDevice} />
          <ThemeButtons theme={theme} setTheme={setTheme} />
          <button className={s.expand} type="button" onClick={() => setExpanded(true)}>Expand preview</button>
        </div>
      </div>
      {canvas}
      {expanded && (
        <dialog ref={dialog} className={s.dialog} onClose={() => setExpanded(false)} aria-label={label + " expanded preview"}>
          <div className={s.dialogBar}>
            <strong>Approximate {label} preview</strong>
            <div className={s.liControls}>
              <DeviceButtons device={device} setDevice={setDevice} />
              <ThemeButtons theme={theme} setTheme={setTheme} />
              <button className={s.expand} type="button" onClick={() => dialog.current?.close()}>Close preview</button>
            </div>
          </div>
          {canvas}
        </dialog>
      )}
    </section>
  );
}
