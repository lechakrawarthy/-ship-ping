"use client";
import { useEffect, useState } from "react";
import { parseJournal, PublicEntry } from "../../lib/radar";
import { repository } from "../../lib/ping";
import "../radar/radar.css";
import { Replay } from "./replay";
export default function Journal() {
  const [rows, list] = useState<PublicEntry[]>([]);
  const [title, name] = useState("Build journal");
  const [status, say] = useState("Opening journal…");
  useEffect(() => {
    let seq = 0;
    async function read() {
      const request = ++seq;
      const repo = repository(
        new URLSearchParams(location.search).get("repo") || "",
      );
      try {
        let data;
        if (repo) {
          const r = await fetch("/api/journal?repo=" + repo);
          if (!r.ok) throw Error();
          data = await r.json();
        } else {
          if (location.hash.length > 6501) throw Error();
          data = JSON.parse(decodeURIComponent(location.hash.slice(1)));
        }
        if (seq !== request) return;
        const entries = parseJournal(data);
        name(repo || "Shared snapshot");
        list(entries.sort((a, b) => b.date.localeCompare(a.date)));
        say(entries.length ? "" : "No public milestones yet.");
      } catch {
        if (request === seq) {
          list([]);
          say(
            "Journal unavailable. Check the link or public ship-ping.json file.",
          );
        }
      }
    }
    read();
    window.addEventListener("hashchange", read);
    return () => {
      seq++;
      window.removeEventListener("hashchange", read);
    };
  }, []);
  return (
    <main className="wrap radar" style={{ maxWidth: 740 }}>
      <small>PUBLIC BUILD JOURNAL</small>
      <h2 style={{ overflowWrap: "anywhere", margin: "16px 0 32px" }}>
        {title}
        <span>.</span>
      </h2>
      <p role="status">{status}</p>
      {!!rows.length && <Replay key={JSON.stringify(rows)} entries={rows} />}
      {rows.map((r, i) => (
        <section className="entry" key={i}>
          <small>{r.date} · IST</small>
          <p style={{ fontSize: 18 }}>{r.text}</p>
          <a target="_blank" rel="noreferrer" href={r.url}>
            Read on {new URL(r.url).hostname} ↗
          </a>
        </section>
      ))}
      <a href="/radar">Create your own journal →</a>
    </main>
  );
}
