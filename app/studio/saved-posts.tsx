"use client";

import { useEffect, useState } from "react";
import { secret } from "../../lib/ping";
import { MAX_PARTS } from "../../lib/formats";

export type SavedPost = {
  id: string;
  platform: "LinkedIn" | "Threads";
  parts: string[];
  tags: boolean;
  time: number;
};

const prefix = "ping-post-v1:";
type Snapshot = Omit<SavedPost, "id" | "time">;

function valid(post: Snapshot) {
  return (
    post &&
    (post.platform === "LinkedIn" || post.platform === "Threads") &&
    typeof post.tags === "boolean" &&
    Array.isArray(post.parts) &&
    post.parts.length > 0 &&
    post.parts.length <= (post.platform === "LinkedIn" ? 1 : MAX_PARTS) &&
    post.parts.every((part) => typeof part === "string" && part.trim()) &&
    !secret(post.parts.join("\n"))
  );
}

function readPosts() {
  const posts: SavedPost[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      const post = JSON.parse(localStorage.getItem(key) || "null");
      if (
        valid(post) &&
        key === prefix + post.id &&
        typeof post.id === "string" &&
        Number.isSafeInteger(post.time)
      )
        posts.push(post);
    } catch {
      // One damaged entry must not prevent opening other drafts.
    }
  }
  return posts.sort((a, b) => b.time - a.time);
}

export function useSavedPosts(enabled: boolean) {
  const [posts, setPosts] = useState<SavedPost[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) return;
    function sync() {
      try {
        setPosts(readPosts());
      } catch {
        /* Show a storage error only when the visitor attempts a save. */
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [enabled]);

  function save(snapshot: Snapshot) {
    if (!enabled || !valid(snapshot)) return false;
    try {
      const post = { ...snapshot, id: crypto.randomUUID(), time: Date.now() };
      localStorage.setItem(prefix + post.id, JSON.stringify(post));
      setPosts(readPosts());
      setError("");
      return true;
    } catch {
      return false;
    }
  }

  function remove(post: SavedPost) {
    if (
      !enabled ||
      !window.confirm("Delete this saved draft from this browser?")
    )
      return;
    try {
      localStorage.removeItem(prefix + post.id);
      setPosts(readPosts());
      setError("");
    } catch {
      setError("Could not delete the saved draft. Check browser storage.");
    }
  }
  return { posts, save, remove, error };
}

export function SavedPosts({
  library,
  onOpen,
  disabled,
}: {
  library: ReturnType<typeof useSavedPosts>;
  onOpen: (post: SavedPost) => void;
  disabled: boolean;
}) {
  if (!library.posts.length) return null;
  return (
    <details className="saved-posts">
      <summary>Saved drafts ({library.posts.length})</summary>
      <p>Only in this browser. Opening a draft never publishes it.</p>
      {library.posts.map((post) => (
        <div className="saved-post" key={post.id}>
          <div>
            <strong>{post.platform}</strong>{" "}
            <small>{new Date(post.time).toLocaleString()}</small>
            <p>{post.parts[0]}</p>
          </div>
          <button
            className="btn"
            disabled={disabled}
            onClick={() => onOpen(post)}
          >
            Open draft
          </button>
          <button className="link-button" onClick={() => library.remove(post)}>
            Delete
          </button>
        </div>
      ))}
      {library.error && <p role="alert">{library.error}</p>}
    </details>
  );
}
