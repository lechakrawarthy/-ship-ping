"use client";
import { useState } from "react";
import Link from "next/link";
import { RotateCcw, ArrowRight, AudioLines } from "lucide-react";
import session from "./session.json";
import "./demo.css";
export default function Tour() {
  const [te, toggle] = useState(false);
  const [step, go] = useState(0);
  return (
    <main className="wrap walkthrough">
      <div className="eyebrow">
        <AudioLines /> Interactive demo · No key needed
      </div>
      <h1>
        Did I actually ship that<span>?</span>
      </h1>
      <p>
        Watch a voice note become a post. Then find three mistakes in a sample
        draft.
      </p>
      <div className="showcase">
        <section>
          <div className="controls">
            <h2>01 / Listen</h2>
            {["English", "తెలుగు"].map((lang, i) => (
              <button
                key={lang}
                lang={i ? "te" : "en"}
                aria-pressed={te === !!i}
                onClick={() => toggle(!!i)}
              >
                {lang}
              </button>
            ))}
          </div>
          <video
            poster="/demo-still.jpg"
            controls
            playsInline
            preload="metadata"
            src={te ? "/demo-15s-te-IN.mp4" : "/demo-15s.mp4"}
            aria-label="Voice to draft recording"
          />
          <p>
            {te
              ? "Telugu dub · Content Studio · Ishita preset"
              : "Synthetic test voice · Live Saaras and Sarvam 105B requests"}
          </p>
          <details>
            <summary>Read transcript and video description</summary>
            <p lang={te ? "te" : "en"}>
              {te
                ? "ఈరోజు build journal-కి audio చేర్చాను. ఇప్పుడు ప్రతి మార్పు వెనకున్న కథ వినొచ్చు."
                : session.note.split(" I plan")[0]}
            </p>
            <p>
              The developer records a note, checks the transcript and selects a
              GitHub change. A draft appears with the commit link.
            </p>
          </details>
          <a href="/demo.mp4">Watch the full 37-second demo ↗</a>
        </section>
        <section>
          <h2>02 / Check the draft</h2>
          <p>
            Recorded API results · Two commits and a synthetic note with an
            added testing plan.
          </p>
          <blockquote>{session.note}</blockquote>
          <a href="https://github.com/lechakrawarthy/-ship-ping/commit/934e3d8">
            934e3d8 · Voiceovers
          </a>{" "}
          ·{" "}
          <a href="https://github.com/lechakrawarthy/-ship-ping/commit/9b63d4a">
            9b63d4a · Chapters
          </a>
          <div aria-live="polite" className="paper">
            {step === 2 ? (
              session.edit
            ) : (
              <>
                <b>Test draft · Deliberate errors</b>
                <br />I added audio to the build journal.{" "}
                {session.cases
                  .filter((c) => !c.expected)
                  .map((c) => (
                    <span key={c.claim} className={step ? "warn" : ""}>
                      {c.claim}{" "}
                    </span>
                  ))}
              </>
            )}
          </div>
          {step > 0 && (
            <details open={step === 1}>
              <summary>Prism · Six evidence checks</summary>
              <p>Estimated support from the supplied sources only.</p>
              {session.cases.map((c) => (
                <div className="score" key={c.claim}>
                  <strong>{(c.yes * 100).toFixed(1)}%</strong>
                  {c.claim}
                </div>
              ))}
            </details>
          )}
          <div className="controls">
            {step < 2 ? (
              <button className="btn primary" onClick={() => go(step + 1)}>
                {step ? "Show Gemma 4 edit" : "Reveal Prism results"}{" "}
                <ArrowRight size={18} />
              </button>
            ) : (
              <Link className="btn dark" href="/studio?demo=proof">
                Edit this example
              </Link>
            )}
            {step > 0 && (
              <button onClick={() => go(0)} aria-label="Reset example">
                <RotateCcw size={18} />
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
