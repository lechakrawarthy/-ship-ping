"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart2, Bookmark, Heart, MessageCircle, Repeat2, Send, ThumbsUp } from "lucide-react";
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

const themes = ["light", "dim", "dark"] as const;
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
        return <span key={i} className={s.link}>{label}</span>;
      })}
    </>
  );
}

function Avatar({ author }: { author: PreviewAuthor }) {
  return author.avatar ? (
    <img className={s.avatar} src={author.avatar} alt="" />
  ) : (
    <span className={s.avatar} aria-hidden="true">
      {(author.name.trim()[0] ?? "Y").toUpperCase()}
    </span>
  );
}

function XCount({ text }: { text: string }) {
  const used = twitter.parseTweet(text).weightedLength;
  const left = 280 - used;
  const deg = Math.min(used / 280, 1) * 360;
  return (
    <span className={left < 0 ? s.over : s.count}>
      <span className={s.ring} style={{ "--deg": `${deg}deg` } as React.CSSProperties} />
      {left < 0 ? `${-left} over the limit` : `${left} left`}
    </span>
  );
}

function XPost({ text, author, last }: { text: string; author: PreviewAuthor; last: boolean }) {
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
        <p className={s.text}><Rich text={text} shortLinks /></p>
        <div className={s.actions} aria-hidden="true">
          <MessageCircle /><Repeat2 /><Heart /><BarChart2 /><Bookmark />
        </div>
        <XCount text={text} />
      </div>
    </article>
  );
}

function LinkedInPost({ text, author }: { text: string; author: PreviewAuthor }) {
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
        <button type="button" className={s.more} onClick={() => setOpen(true)}>…more</button>
      )}
      <div className={s.liActions} aria-hidden="true">
        <span><ThumbsUp />Like</span>
        <span><MessageCircle />Comment</span>
        <span><Repeat2 />Repost</span>
        <span><Send />Send</span>
      </div>
      <span className={text.length > 3000 ? s.over : s.count}>{text.length} / 3000</span>
    </article>
  );
}

export default function PostPreviewPanel({ platform, posts, author }: Props) {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [theme, setTheme] = useState<(typeof themes)[number]>("light");
  const name = platform === "x" ? "X" : "LinkedIn";

  return (
    <section className={s.panel} data-theme={theme} aria-label={`${name} preview`}>
      <div className={s.bar}>
        <span>Approximate {name} preview</span>
        <div className={s.group} role="group" aria-label="Screen size">
          {(["desktop", "phone"] as const).map((d) => (
            <button type="button" key={d} aria-pressed={device === d} onClick={() => setDevice(d)}>
              {d === "desktop" ? "Desktop" : "Phone"}
            </button>
          ))}
        </div>
        <div className={s.group} role="group" aria-label="Preview colors">
          {themes.map((t) => (
            <button type="button" key={t} aria-pressed={theme === t} onClick={() => setTheme(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className={s.stage}>
        <div className={device === "phone" ? s.phone : s.desktop}>
          {platform === "x"
            ? posts.map((p, i) => (
                <XPost key={i} text={p} author={author} last={i === posts.length - 1} />
              ))
            : <LinkedInPost text={posts[0] ?? ""} author={author} />}
        </div>
      </div>
    </section>
  );
}
