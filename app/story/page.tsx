"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { example, readStory, type Story } from "../../lib/story";
import "./story.css";
export default function Page() {
  const [value, set] = useState<Story | null>();
  useEffect(() => {
    function load() {
      set(location.hash ? readStory(location.hash.slice(1)) : example);
    }
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  if (!value)
    return (
      <main className="wrap story">
        <h1>
          {value === null
            ? "This story link is incomplete or unsafe."
            : "Opening story…"}
        </h1>
        <Link href="/studio">Open Studio</Link>
      </main>
    );
  const own = value === example;
  return (
    <main className="wrap story">
      <small>
        {own
          ? "BUILD JOURNAL   /   28 DEC 2026"
          : "SHARED BY A BUILDER   /   UNVERIFIED"}
      </small>
      <h1>{own ? "Ten languages. One broken switch." : "What changed?"}</h1>
      <div className="story-grid">
        <section>
          <h2>Before</h2>
          <p>{value.before}</p>
          <h2>After</h2>
          <p>{value.after}</p>
          <a href={value.url} target="_blank" rel="noreferrer">
            Inspect commit {value.url.split("/").pop()?.slice(0, 7)} ↗
          </a>
          <p className="fine">
            The author chose this commit. Open the diff to judge the claim
            yourself.
          </p>
          {own && (
            <details>
              <summary>What the tests established</summary>
              <p>
                Ten separate runs missed the second click. A friend tried Hindi,
                then Malayalam. The editor sent the translated text back to an
                English-only helper. With a Hindi-only result the second request
                never left the browser.
              </p>
              <p>
                We replayed all ten targets with mocked responses, then tested
                Hindi and Malayalam live. Native-speaker review is still
                planned.
              </p>
            </details>
          )}
        </section>
        {own && (
          <section>
            <h2>Watch the fix</h2>
            <video
              preload="metadata"
              aria-label="Studio translation workflow with open captions"
              controls
              playsInline
              src="/day4.mp4"
            />
            <p className="fine">
              Synthetic voice · Local Studio · Live Sarvam responses · One
              deliberately false claim for the review test.
            </p>
            <details>
              <summary>Transcript and description</summary>
              <p>
                “Today I fixed a translation bug. I can switch from Hindi to
                Malayalam without losing the English draft.”
              </p>
              <p>
                Saaras transcribes the note. The builder selects the commit and
                adds an unsupported claim about 500 languages to a 105B draft.
                Prism flags it. Gemma removes it. The builder translates to
                Hindi and Malayalam, restores English and copies the Markdown.
              </p>
            </details>
          </section>
        )}
      </div>
      <div className="actions">
        <Link className="btn primary" href="/studio?demo=proof">
          Try the recorded review →
        </Link>
        <Link href="/studio">Start your own post</Link>
      </div>
    </main>
  );
}
