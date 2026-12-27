"use client";

import { useEffect, useRef, useState } from "react";
import {
  BarChart2,
  Bookmark,
  Heart,
  Image as ImageIcon,
  ListTodo,
  MapPin,
  MessageCircle,
  Monitor,
  Repeat2,
  Search,
  Send,
  Smile,
  Smartphone,
  ThumbsUp,
} from "lucide-react";
import twitter from "twitter-text";
import s from "./PostPreviewPanel.module.css";

export type PreviewAuthor = {
  name: string;
  handle: string; // without @
  headline: string; // LinkedIn only
  avatar?: string; // image URL or data: URI
};

type Props = {
  platform: "x" | "linkedin";
  /** One string per post. Pass several for an X thread. */
  posts: string[];
  author: PreviewAuthor;
};

type Theme = "light" | "dim" | "dark";
type Device = "desktop" | "phone";
type Feed = "foryou" | "following";

const themes: Theme[] = ["light", "dim", "dark"];
const themeLabels: Record<Theme, string> = {
  light: "Light",
  dim: "Dim",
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
  const cls = small ? `${s.avatar} ${s.avatarSmall}` : s.avatar;
  return author.avatar ? (
    <img className={cls} src={author.avatar} alt="" />
  ) : (
    <span className={cls} aria-hidden="true">
      {(author.name.trim()[0] ?? "Y").toUpperCase()}
    </span>
  );
}

/** Character ring for one X post. */
function XCounter({ text }: { text: string }) {
  const used = twitter.parseTweet(text).weightedLength;
  const left = 280 - used;
  const deg = Math.min(used / 280, 1) * 360;
  return (
    <span className={left < 0 ? s.over : s.count}>
      <span>{left < 0 ? `${-left} over the limit` : `${left} left`}</span>
      <span
        className={s.ring}
        style={{ "--deg": `${deg}deg` } as React.CSSProperties}
        aria-hidden="true"
      />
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
        Phone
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

function XComposer({ text, author }: { text: string; author: PreviewAuthor }) {
  const empty = !text.trim();
  return (
    <div
      className={s.composer}
      role="group"
      aria-label="Composer preview"
      data-testid="x-composer"
    >
      <Avatar author={author} />
      <div className={s.composerBody}>
        <div
          className={
            empty ? `${s.composerText} ${s.composerEmpty}` : s.composerText
          }
        >
          {empty ? "What is happening?!" : <Rich text={text} shortLinks />}
        </div>
        <div className={s.composerBar}>
          <span className={s.tools} aria-hidden="true">
            <ImageIcon size={18} />
            <ListTodo size={18} />
            <Smile size={18} />
          </span>
          <span className={s.submit}>
            <XCounter text={text} />
            <button
              type="button"
              className={s.postButton}
              disabled
              title="Posting is disabled in this preview"
            >
              Post
            </button>
          </span>
        </div>
      </div>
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
          <Rich text={text} shortLinks />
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

function XPreview({
  posts,
  author,
}: {
  posts: string[];
  author: PreviewAuthor;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const [theme, setTheme] = useState<Theme>("light");
  const [feed, setFeed] = useState<Feed>("foryou");
  const list = posts.length ? posts : [""];

  return (
    <section
      className={`${s.panel} ${s.xPanel}`}
      data-theme={theme}
      data-device={device}
      aria-label="X preview"
    >
      <div className={s.xShell}>
        <div className={s.column} data-testid="x-column">
          <div className={s.timeline}>
            <div
              className={s.feedTabs}
              role="tablist"
              aria-label="Timeline"
              data-testid="x-feed-tabs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={feed === "foryou"}
                onClick={() => setFeed("foryou")}
              >
                For you
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={feed === "following"}
                onClick={() => setFeed("following")}
              >
                Following
              </button>
            </div>
            <XComposer text={list[0] ?? ""} author={author} />
            <div className={s.timelinePosts}>
              {list.map((p, i) => (
                <XPost
                  key={i}
                  text={p}
                  author={author}
                  last={i === list.length - 1}
                />
              ))}
            </div>
          </div>
        </div>
        <aside
          className={s.settings}
          aria-label="Preview settings"
          data-testid="x-settings"
        >
          <span className={s.approx}>Approximate X preview</span>
          <strong className={s.settingsTitle}>Preview settings</strong>
          <div className={s.setting}>
            <span className={s.settingLabel}>Theme</span>
            <ThemeButtons theme={theme} setTheme={setTheme} />
          </div>
          <div className={s.setting}>
            <span className={s.settingLabel}>Screen size</span>
            <DeviceButtons device={device} setDevice={setDevice} />
          </div>
          <span className={s.settingsNote}>
            Approximate layout only. Nothing here is posted.
          </span>
        </aside>
      </div>
    </section>
  );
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
      <p ref={ref} className={open ? s.text : `${s.text} ${s.clamp}`}>
        <Rich text={text} shortLinks={false} />
      </p>
      {folds && !open && (
        <button type="button" className={s.more} onClick={() => setOpen(true)}>
          …more
        </button>
      )}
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
      <span className={text.length > 3000 ? s.over : s.count}>
        {text.length} / 3000
      </span>
    </article>
  );
}

function LinkedInPreview({
  posts,
  author,
}: {
  posts: string[];
  author: PreviewAuthor;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const [theme, setTheme] = useState<Theme>("light");

  return (
    <section
      className={`${s.panel} ${s.liPanel}`}
      data-theme={theme}
      data-device={device}
      aria-label="LinkedIn preview"
    >
      <div className={s.liBar}>
        <span className={s.approx}>Approximate LinkedIn preview</span>
        <div className={s.liControls}>
          <DeviceButtons device={device} setDevice={setDevice} />
          <ThemeButtons theme={theme} setTheme={setTheme} />
        </div>
      </div>
      <div className={s.liFeed}>
        <div className={s.liShell}>
          <div className={s.liTopbar} data-testid="li-topbar">
            <Avatar author={author} small />
            <span
              className={s.search}
              aria-hidden="true"
              data-testid="li-search"
            >
              <Search size={16} />
              <span>Search</span>
            </span>
          </div>
          <div className={s.liFeedBody}>
            <LinkedInPost text={posts[0] ?? ""} author={author} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function PostPreviewPanel({ platform, posts, author }: Props) {
  return platform === "x" ? (
    <XPreview posts={posts} author={author} />
  ) : (
    <LinkedInPreview posts={posts} author={author} />
  );
}
