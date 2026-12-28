"use client";

import { useState, useEffect, type ReactNode } from "react";
import {
  BarChart2, Bell, Bookmark, Briefcase, CalendarDays, Camera, Compass, FileText,
  Heart, Home, LayoutGrid, Mail, MessageCircle, MoreHorizontal, Plus, Search,
  Send, Users, UserRound,
  type LucideIcon,
} from "lucide-react";
import type { PreviewAuthor } from "./PostPreviewPanel";
import PlatformMark from "./PlatformMark";
import s from "./SocialFrame.module.css";

type Platform = "x" | "linkedin" | "threads";
type Item = [string, LucideIcon];

const navigation: Record<Platform, Item[]> = {
  x: [
    ["Home", Home], ["Explore", Search], ["Notifications", Bell],
    ["Messages", Mail], ["Bookmarks", Bookmark], ["Profile", UserRound],
    ["More", MoreHorizontal],
  ],
  linkedin: [
    ["Home", Home], ["My Network", Users], ["Jobs", Briefcase],
    ["Messaging", MessageCircle], ["Notifications", Bell], ["Me", UserRound],
    ["For Business", LayoutGrid],
  ],
  threads: [
    ["Home", Home], ["New thread", Plus], ["Search", Search],
    ["Messages", Send], ["Activity", Heart], ["Profile", UserRound],
    ["Insights", BarChart2], ["More", MoreHorizontal],
  ],
};

function Brand({ platform }: { platform: Platform }) {
  return (
    <div className={s.brand}>
      <PlatformMark platform={platform} />
      {platform === "threads" && <strong className={s.brandName}>Threads</strong>}
    </div>
  );
}

function Initial({ author }: { author: PreviewAuthor }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [author.avatar]);
  if (author.avatar && !broken) {
    return <img className={s.initial} src={author.avatar} alt="" onError={() => setBroken(true)} />;
  }
  return <span className={s.initial}>{(author.name.trim()[0] || "Y").toUpperCase()}</span>;
}

function NavItems({ platform }: { platform: Platform }) {
  return <>{navigation[platform].map(([label, Icon]) => (
    <div className={s.navItem + (platform === "x" && label === "Profile" ? " " + s.activeNav : "")} key={label}>
      <Icon size={19} strokeWidth={1.8} />
      <span>{label}</span>
    </div>
  ))}</>;
}

function SearchBox({ platform }: { platform: Platform }) {
  return <div className={s.search}><Search size={16} />
    <span>{platform === "x" ? "Search x.com" : "Search"}</span>
  </div>;
}

function Topics({ title }: { title: string }) {
  return <div className={s.widget}>
    <strong className={s.widgetTitle}>{title}</strong>
    {["Developer tools", "Open source", "Technology"].map(topic => (
      <div className={s.topic} key={topic}><span>Topic</span><b>{topic}</b></div>
    ))}
  </div>;
}

/** Decorative platform chrome surrounding the actual draft preview. */
export default function SocialFrame({
  platform, author, mobile, parts, children,
}: {
  platform: Platform;
  author: PreviewAuthor;
  mobile: boolean;
  parts: number;
  children: ReactNode;
}) {
  return (
    <div className={s.frame} data-platform={platform} data-mobile={mobile}>
      {platform === "linkedin" ? (
        <div className={s.linkedinHeader} aria-hidden="true">
          <Brand platform={platform} />
          <SearchBox platform={platform} />
          <div className={s.headerNav}><NavItems platform={platform} /></div>
        </div>
      ) : mobile ? (
        <div className={s.mobileHeader} aria-hidden="true">
          <Brand platform={platform} /><SearchBox platform={platform} />
        </div>
      ) : null}
      <div className={s.layout}>
        {!mobile && <aside className={s.left} aria-hidden="true">
          {platform === "linkedin" ? (
            <>
              <div className={s.profileCard}>
                <div className={s.cover} />
                <div className={s.profileInfo}>
                  <Initial author={author} />
                  <b>{author.name}</b><span>{author.headline}</span>
                </div>
              </div>
              <div className={s.navCard}>
                <div className={s.navItem}><Bookmark size={18} /><span>Saved items</span></div>
                <div className={s.navItem}><Users size={18} /><span>Groups</span></div>
                <div className={s.navItem}><FileText size={18} /><span>Newsletters</span></div>
                <div className={s.navItem}><CalendarDays size={18} /><span>Events</span></div>
              </div>
            </>
          ) : (
            <>
              <Brand platform={platform} />
              <NavItems platform={platform} />
              {platform === "x" && <div className={s.postPill}>Post</div>}
              <div className={s.railProfile}><Initial author={author} /><span>{author.name}</span></div>
            </>
          )}
        </aside>}
        <div className={s.main}>
          {platform === "x" && <div className={s.xHeading} aria-hidden="true">
            <strong>{author.name || "Your name"}</strong>
            <div className={s.xCover} />
            <div className={s.xProfile}>
              <Initial author={author} />
              <b>{author.name || "Your name"}</b>
              <span>@{author.handle || "yourhandle"}</span>
              {author.headline && <span>{author.headline}</span>}
            </div>
            <div className={s.feedNav}><span>Posts</span><span>Replies</span><span>Media</span><span>Likes</span></div>
          </div>}
          {platform === "threads" && <div className={s.threadHeading} aria-hidden="true">Thread</div>}
          {children}
        </div>
        {!mobile && <aside className={s.right} aria-hidden="true">
          {platform === "x" ? (
            <><SearchBox platform={platform} /><Topics title="What’s happening" />
              <div className={s.widget}><strong className={s.widgetTitle}>Explore</strong>
                <div className={s.topic}><Compass size={16} /><b>Discover topics</b></div>
              </div>
            </>
          ) : platform === "linkedin" ? (
            <><Topics title="LinkedIn News" />
              <div className={s.footer}>About · Accessibility · Help Center<br />Privacy &amp; Terms</div>
            </>
          ) : (
            <><div className={s.widget}>
              <strong className={s.widgetTitle}>Log in or sign up for Threads</strong>
              <p className={s.widgetDescription}>See what people are talking about.</p>
              <div className={s.loginPill}><Camera size={16} /> Continue with Instagram</div>
            </div><div className={s.widget}>
              <strong className={s.widgetTitle}>Thread details</strong>
              <div className={s.topic}><span>Author</span><b>{author.handle}</b></div>
              <div className={s.topic}><span>Posts</span><b>{parts}</b></div>
            </div><Topics title="Explore Threads" /></>
          )}
        </aside>}
      </div>
      {mobile && <div className={s.mobileNav} aria-hidden="true"><NavItems platform={platform} /></div>}
    </div>
  );
}
