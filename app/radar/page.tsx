"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Radar, Flame, Send, BookOpen, Plus } from "lucide-react";
import { canonical, day, Entry, scores, shared, stages } from "../../lib/radar";
import { secret, repository } from "../../lib/ping";
import "./radar.css";
import { Cowork } from "./cowork";
import { safeJournal } from "../../lib/cowork";
const store = "ship-radar-v1";
export default function Dashboard() {
  const [rows, list] = useState<Entry[]>([]);
  const [text, edit] = useState("");
  const [url, link] = useState("");
  const [date, when] = useState("");
  const [today, now] = useState("");
  const [status, mark] = useState<Entry["status"]>("Published");
  const [msg, say] = useState("");
  const [repo, change] = useState("");
  const [snapshot, show] = useState("");
  const [base, setBase] = useState("");
  useEffect(() => {
    setBase(location.origin);
    now(day());
    when(day());
    const interval = setInterval(() => now(day()), 15000);
    try {
      const saved = JSON.parse(localStorage.getItem(store) || "[]");
      if (Array.isArray(saved)) list(saved);
      const studio = JSON.parse(sessionStorage.getItem("ping-v1") || "{}");
      if (studio.repo) change(studio.repo);
      const params = new URLSearchParams(location.search);
      if (params.get("draft") === "1")
        edit(
          (studio.draft || "")
            .split("## Related commits")[0]
            .trim()
            .slice(0, 6000),
        );
      // The studio stores the post URL and summary right before linking here
      // after a direct publish. Read it once, then remove it.
      if (params.get("log") === "1") {
        const raw = localStorage.getItem("ping-radar-prefill-v1");
        localStorage.removeItem("ping-radar-prefill-v1");
        if (raw) {
          try {
            const prefill = JSON.parse(raw);
            const href =
              prefill && typeof prefill.url === "string"
                ? canonical(prefill.url)
                : null;
            if (href) link(prefill.url.trim());
            edit(
              (href && typeof prefill.text === "string" && prefill.text.trim()
                ? prefill.text
                : (studio.draft || "").split("## Related commits")[0]
              )
                .trim()
                .slice(0, 6000),
            );
          } catch {
            // Stale prefill is ignored; the form still works.
          }
        }
      }
    } catch {
      say("Browser storage unavailable.");
    }
    return () => clearInterval(interval);
  }, []);
  function save(next: Entry[]) {
    try {
      localStorage.setItem(store, JSON.stringify(next));
      list(next);
      show("");
      say("Saved in this browser.");
      return true;
    } catch {
      say("Could not save. Check browser storage.");
      return false;
    }
  }
  function add() {
    const href = canonical(url);
    if (!href || !text.trim() || secret(text + " " + url))
      return say(
        "Add a public HTTPS post link and a summary with no credentials.",
      );
    if (rows.some((r) => r.url === href))
      return say("This post is already on Radar.");
    if (
      save(
        [
          {
            id: crypto.randomUUID(),
            text: text.trim(),
            url: href,
            date,
            status,
            share: false,
          },
          ...rows,
        ].sort((a, b) => b.date.localeCompare(a.date)),
      )
    ) {
      link("");
      edit("");
      mark("Published");
      when(day());
    }
  }
  const proposed = shared(rows);
  const allowed = safeJournal(proposed);
  const selected = allowed ? proposed : [];
  const slug = repository(repo);
  const { points, left, streak } = scores(rows, today);
  function makeSnapshot() {
    if (!selected.length || !safeJournal(selected)) return;
    const hash = encodeURIComponent(JSON.stringify(selected));
    if (hash.length > 6500) {
      say(
        "Snapshot too long. Choose fewer entries or export the journal file.",
      );
      return;
    }
    show(base + "/journal#" + hash);
  }
  return (
    <main className="wrap radar">
      <small>WORKSPACE / {today} IST</small>
      <div className="radarTitle">
        <h2>
          Ping Radar<span>.</span>
        </h2>
        <Link href="/studio" className="btn dark">
          <Plus size={17} /> New ping
        </Link>
      </div>
      <p>
        Private to this browser. Mark review results from the{" "}
        <a
          href="https://www.sarvam.ai/year-end-hackathon#leaderboard"
          target="_blank"
          rel="noreferrer"
        >
          official leaderboard ↗
        </a>
        .
      </p>
      <section className="metrics">
        {[
          [Send, left + "/5", "Post slots left today"],
          [Flame, streak, "Posting streak · days"],
          [Radar, points, "Estimated social points"],
          [BookOpen, selected.length, "Journal entries"],
        ].map(([Icon, n, title]) => {
          const Visual = Icon as typeof Send;
          return (
            <div key={String(title)}>
              <Visual size={23} />
              <strong>{String(n)}</strong>
              {String(title)}
            </div>
          );
        })}
      </section>
      <div className="radarGrid">
        <section>
          <h3>Log a published post</h3>
          <p>
            Pending and approved posts use a daily slot. Approved posts count
            for 4 points each, up to five per publication day. Nothing here is
            submitted to Sarvam.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <label>
              Public post URL
              <input
                type="url"
                placeholder="https://dev.to/…"
                required
                value={url}
                onChange={(e) => link(e.target.value)}
              />
            </label>
            <label>
              Journal summary
              <textarea
                required
                rows={4}
                maxLength={6000}
                placeholder="What changed, and why?"
                value={text}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <div className="pair">
              <label>
                Published · IST
                <input
                  type="date"
                  required
                  value={date}
                  max={today}
                  onChange={(e) => when(e.target.value)}
                />
              </label>
              <label>
                Wall status
                <select
                  value={status}
                  onChange={(e) => mark(e.target.value as Entry["status"])}
                >
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <button className="btn primary">Save post</button>
          </form>
          <p role="status">{msg}</p>
        </section>
        <section>
          <h3>Build history</h3>
          {!rows.length && (
            <div className="empty">
              <img src="/courier.svg" alt="" width="160" />
              <b>Your first post goes here.</b>
              <p>Add its link, then choose what belongs in your journal.</p>
            </div>
          )}
          {rows.map((r) => (
            <div className="entry" key={r.id}>
              <small>{r.date}</small>
              <p>{r.text}</p>
              <a href={r.url} target="_blank" rel="noreferrer">
                {new URL(r.url).hostname} ↗
              </a>
              <div className="pair">
                <select
                  aria-label={"Review for " + r.url}
                  value={r.status}
                  onChange={(e) =>
                    save(
                      rows.map((v) =>
                        v === r
                          ? { ...r, status: e.target.value as Entry["status"] }
                          : v,
                      ),
                    )
                  }
                >
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={r.share}
                    onChange={() =>
                      save(
                        rows.map((v) =>
                          v === r ? { ...r, share: !r.share } : v,
                        ),
                      )
                    }
                  />{" "}
                  Include in journal
                </label>
              </div>
              <button
                className="subtle"
                onClick={() => {
                  if (
                    confirm(
                      "Remove this entry from this browser? Shared snapshots will still work.",
                    )
                  )
                    save(rows.filter((v) => v !== r));
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </div>
      <section className="share">
        <h3>Public build journal</h3>
        <p>
          Only checked summaries, dates and post URLs appear. Review them before
          sharing. A snapshot embeds these entries in the link and cannot be
          revoked. Anyone with the link can read it.
        </p>
        {!allowed && (
          <p role="alert">
            Check selected entries for email, credentials or invalid links
            before sharing. Deselect unsafe entries.
          </p>
        )}
        {selected.length > 0 && (
          <details open>
            <summary>Public preview · {selected.length} selected</summary>
            <p>
              Check names and private details manually. Only common credential
              and email patterns are detected.
            </p>
            {selected.map((e) => (
              <blockquote
                key={e.url}
                style={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
              >
                {e.date}
                <br />
                {e.text}
                <br />
                {e.url}
              </blockquote>
            ))}
          </details>
        )}
        <Cowork key={JSON.stringify(selected)} entries={selected} />
        <div className="pair">
          <button
            className="btn dark"
            disabled={!selected.length}
            onClick={makeSnapshot}
          >
            Create snapshot link
          </button>
          {selected.length > 0 && (
            <a
              download="ship-ping.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(selected, null, 2))
              }
            >
              Download ship-ping.json
            </a>
          )}
        </div>
        {snapshot && (
          <>
            <input
              aria-label="Snapshot link"
              value={snapshot}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <a target="_blank" rel="noreferrer" href={snapshot}>
              Preview snapshot ↗
            </a>
          </>
        )}
        <details>
          <summary>Use a permanent GitHub-backed link</summary>
          <p>
            Commit the downloaded file at the root of a public repository on its
            default branch. Replace it to update the timeline or remove entries.
            Allow a minute for changes to appear.
          </p>
          <input
            aria-label="Journal repository"
            placeholder="owner/repo"
            value={repo}
            onChange={(e) => change(e.target.value)}
          />
          {slug && (
            <a
              href={base + "/journal?repo=" + slug}
              target="_blank"
              rel="noreferrer"
            >
              {base}/journal?repo={slug}
            </a>
          )}
        </details>
      </section>
    </main>
  );
}
