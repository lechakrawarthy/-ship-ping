"use client";
import { commits, recordedNote, recordedDraft, Recorded } from "./recorded";
import { ShareStory } from "./share-story";
import Markdown from "react-markdown";
import { provider } from "./provider";
import { Narrator } from "./narrator";
import { Variants } from "./variants";

import { useState, useEffect } from "react";
import {
  Copy,
  ArrowRight,
  GitBranch,
  SquarePen,
  Mic,
  Check,
} from "lucide-react";
import Link from "next/link";
import { languages, translateDraft, segments } from "../../lib/translation";
import {
  editions,
  revise,
  current,
  restore,
  type Target,
  type Editions,
} from "../../lib/editions";
import Recorder from "./recorder";
import { context, type Evidence } from "../../lib/evidence";
import { Change, format, secret, checkTags } from "../../lib/ping";
import { InterviewPanel } from "./interview-panel";
import { interview } from "../../lib/interview";
import { NoteImport } from "./screenshot";
import { Review } from "./review";
const sample =
  "I picked Post More Online even though I avoid social feeds. Today I wrote down the idea for [ship]ping. My first test will be a voice note in Tanglish and a GitHub commit. Can the draft keep the technical details and still sound like me?";
const first = {
  title: "prd,inital plan",
  sha: "c77df2b",
  url: "https://github.com/lechakrawarthy/-ship-ping/commit/c77df2b",
};
export default function Studio({
  live: serverKey,
  recorded,
  demo,
}: {
  live: boolean;
  recorded: boolean;
  demo: boolean;
}) {
  const [key, connect] = useState("");
  const [preview, showPreview] = useState(false);
  const live = serverKey || !!key;
  const ai = provider(key);
  const [note, write] = useState(recorded ? recordedNote : demo ? sample : "");
  const [repo, changeRepo] = useState(demo ? "lechakrawarthy/-ship-ping" : "");
  const [changes, list] = useState<Change[]>(
    recorded ? commits : demo ? [first] : [],
  );
  const [chosen, choose] = useState<Change[]>(
    recorded ? commits : demo ? [first] : [],
  );
  const [details, inspect] = useState<
    Record<string, { files: Evidence; count: number }>
  >({});
  const [include, attach] = useState<string[]>([]);
  async function analyze(sha: string) {
    set("Inspecting");
    notify("Reading changed files…");
    try {
      const res = await fetch(
        "/api/changes?" + new URLSearchParams({ repo, sha }),
      );
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      inspect((old) => ({ ...old, [sha]: data }));
      notify("");
    } catch {
      notify("Could not load file details. Continue with the commit title.");
    } finally {
      set("");
    }
  }
  const [event, toggle] = useState(true);
  const [book, openBook] = useState(() =>
    editions(
      recorded ? recordedDraft : demo ? format(sample, [first], true) : "",
    ),
  );
  const draft = current(book);
  const edit = (text: string) => openBook(revise(book, text));
  const [backup, remember] = useState<Editions | null>(null);
  const previous = backup ? current(backup) : "";
  function replace(next: Editions) {
    remember(book);
    openBook(next);
  }
  const [busy, set] = useState("");
  const [message, say] = useState("");
  const [status, notify] = useState("");
  const [ready, start] = useState(false);

  useEffect(() => {
    if (!demo)
      try {
        const saved = JSON.parse(localStorage.getItem("ping-v1") || "null");
        if (
          saved &&
          typeof saved.draft === "string" &&
          typeof saved.note === "string" &&
          Array.isArray(saved.chosen) &&
          Array.isArray(saved.changes)
        ) {
          write(saved.note);
          openBook(restore(saved.book, saved.draft));
          toggle(saved.event);
          changeRepo(saved.repo);
          choose(saved.chosen);
          list(saved.changes);
          if (typeof saved.previous === "string" && saved.previous)
            remember(restore(saved.backup, saved.previous));
        }
      } catch {
        say("Could not restore local edits.");
      }
    start(true);
  }, [demo]);
  useEffect(() => {
    if (ready && !demo)
      try {
        if (secret(JSON.stringify({ book, note, backup, repo, chosen }))) {
          say(
            "Possible credential detected. Autosave paused. Remove it to resume.",
          );
          return;
        }
        localStorage.setItem(
          "ping-v1",
          JSON.stringify({
            note,
            draft,
            event,
            repo,
            chosen,
            changes,
            previous,
            book,
            backup,
          }),
        );
      } catch {
        say("Local storage unavailable. Copy before leaving.");
      }
  }, [
    note,
    draft,
    event,
    ready,
    demo,
    repo,
    chosen,
    changes,
    previous,
    book,
    backup,
  ]);
  async function load() {
    set("Fetching");
    notify("");
    try {
      const r = await fetch("/api/commits?repo=" + encodeURIComponent(repo));
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      list(data);
      choose([]);
      notify(
        data.length
          ? "Select only the changes you want included."
          : "No commits found.",
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Cannot load repository.");
    } finally {
      set("");
    }
  }
  async function create() {
    if (
      savedLanguages.length &&
      !window.confirm(
        "Start a new draft? This replaces the current translations. You can restore the previous draft until the next action.",
      )
    )
      return;
    set("Drafting");
    say("");
    try {
      let text = note;
      if (live) {
        text = await ai.generate(
          note,
          chosen.map((c) =>
            context(
              c.title,
              include.includes(c.sha) ? details[c.sha]?.files : undefined,
            ),
          ),
        );
      }
      replace(editions(format(text, chosen, event)));
      say(
        live
          ? "Generated by Sarvam 105B. Review each claim."
          : "Formatted locally. No AI request made.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not generate draft.");
    } finally {
      set("");
    }
  }
  const issues = event ? checkTags(draft) : [];
  const evidence = [note, ...chosen.map((c) => c.title)].join("\n");
  const unsafe = secret(draft) || secret(note);
  const [language, selectLanguage] = useState<Target>("hi-IN");
  const original = book.english;
  const savedLanguages = Object.keys(book.copies) as Target[];
  function switchView(active: Target | null) {
    if (book.active !== active) replace({ ...book, active });
    if (active) selectLanguage(active);
    say("");
  }
  async function translate() {
    const cached = book.copies[language];
    if (cached?.source === original) {
      switchView(language);
      say("Opened saved translation. No credits used.");
      return;
    }
    if (
      cached &&
      !window.confirm(
        "English has changed. Replace your saved " +
          languages[language] +
          " version? Cancel to keep it.",
      )
    )
      return;
    set("Translating");
    say("");
    try {
      const text = await translateDraft(original, (input) =>
        ai.translate(input, language),
      );
      replace({
        ...book,
        active: language,
        copies: { ...book.copies, [language]: { text, source: original } },
      });
      say("Translated with Mayura. Check names and meaning before sharing.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Translation failed.");
    } finally {
      set("");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      say("Markdown copied. Nothing was published.");
    } catch {
      showPreview(false);
      const field = document.querySelector<HTMLTextAreaElement>("#draft");
      field?.select();
      say("Use Ctrl+C or Cmd+C to copy the selection.");
    }
  }
  return (
    <main className="wrap studio">
      <div className="studiohead">
        <div>
          <small>STUDIO / DEV COMMUNITY</small>
          <h2>
            Send a ping<span>.</span>
          </h2>
        </div>
        <Link href={demo ? "/studio" : "/studio?demo=1"}>
          {demo ? "Leave sample" : "Try sample"} →
        </Link>
      </div>
      <div className="connection">
        <div className="row">
          <span className={"chip " + (live ? "online" : "")}>
            {demo ? "Sample" : live ? "Sarvam enabled" : "Local mode"}
          </span>
          <p>
            {demo
              ? recorded
                ? "Recorded example. Inspect a claim, apply the edit and copy your draft. Nothing is saved."
                : "Try a sample draft. Changes here are temporary."
              : live
                ? "Your chosen inputs go to Sarvam. Drafts stay in this browser."
                : "Type or record for playback. Connect your own key for AI."}
          </p>
        </div>
        {!demo &&
          !serverKey &&
          (key ? (
            <button disabled={!!busy} onClick={() => connect("")}>
              Disconnect key
            </button>
          ) : (
            <details>
              <summary>Connect Sarvam</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const field = e.currentTarget.elements.namedItem(
                    "clientKey",
                  ) as HTMLInputElement;
                  connect(field.value.trim());
                  field.value = "";
                }}
              >
                <p>
                  Optional. Your key stays in memory on this page. Audio, text
                  and your key go directly to Sarvam when you use AI. Your
                  account is billed. Refresh to disconnect.
                </p>
                <div className="row">
                  <input
                    name="clientKey"
                    aria-label="Sarvam API key"
                    type="password"
                    required
                    autoComplete="off"
                    placeholder="Your Sarvam API key"
                  />
                  <button className="btn dark" disabled={!!busy}>
                    Connect
                  </button>
                </div>
              </form>
            </details>
          ))}
      </div>
      <div className="panels">
        <section className="panel">
          <h3>
            <Mic />
            1. Record or type an update
          </h3>
          <fieldset disabled={!!busy && busy !== "Audio"}>
            <Recorder
              transcribePart={ai.transcribe}
              live={live}
              append={(t) => write((n) => [n, t].filter(Boolean).join(" "))}
              lock={(b) => set(b ? "Audio" : "")}
            />
          </fieldset>
          <fieldset disabled={!!busy}>
            <textarea
              aria-label="Voice note or typed update"
              value={note}
              maxLength={3000}
              onChange={(e) => write(e.target.value)}
              placeholder="What did you ship? What surprised you?"
              rows={5}
            />
            {live && (
              <NoteImport
                read={ai.screenshot}
                space={3000 - note.length - (note ? 1 : 0)}
                append={(s) => write((n) => [n, s].filter(Boolean).join("\n"))}
              />
            )}
            <InterviewPanel
              space={3000 - note.length - (note ? 1 : 0)}
              append={(s) => write((n) => [n, s].filter(Boolean).join("\n"))}
            />
            <NoteImport
              interview
              read={interview}
              space={3000 - note.length - (note ? 1 : 0)}
              append={(s) => write((n) => [n, s].filter(Boolean).join("\n"))}
            />
            <h3>
              <GitBranch />
              2. Pick commits (optional)
            </h3>
            <div className="row">
              <input
                aria-label="Public GitHub repository"
                placeholder="owner/repository (optional)"
                value={repo}
                onChange={(e) => {
                  changeRepo(e.target.value);
                  inspect({});
                  attach([]);
                  list([]);
                  choose([]);
                  notify("");
                }}
              />
              <button className="btn" disabled={!repo.trim()} onClick={load}>
                {busy === "Fetching" ? "Loading…" : "Fetch"}
              </button>
            </div>
            <p role="status">{status}</p>
            <div className="commits">
              {changes.map((c) => (
                <div className="row" key={c.sha}>
                  <label>
                    <input
                      type="checkbox"
                      checked={chosen.some((v) => v.sha === c.sha)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...chosen, c]
                            : chosen.filter((v) => v.sha !== c.sha),
                        )
                      }
                    />
                    {c.title}
                  </label>
                  <a target="_blank" rel="noreferrer" href={c.url}>
                    {c.sha.slice(0, 7)}
                  </a>
                </div>
              ))}
            </div>
            {chosen
              .filter((c) => c.sha.length === 40)
              .map((c) => (
                <div className="evidence" key={c.sha}>
                  {details[c.sha] ? (
                    <details open>
                      <summary>
                        {c.sha.slice(0, 7)} · {details[c.sha].files.length} of{" "}
                        {details[c.sha].count} files
                      </summary>
                      {details[c.sha].files.map((f, i) => (
                        <p key={i}>
                          {f.status} {f.path} +{f.added} −{f.removed}{" "}
                          {f.symbols.join(", ")}
                        </p>
                      ))}
                      <label>
                        <input
                          type="checkbox"
                          checked={include.includes(c.sha)}
                          onChange={(e) =>
                            attach(
                              e.target.checked
                                ? [...include, c.sha]
                                : include.filter((id) => id !== c.sha),
                            )
                          }
                        />
                        Include file and symbol names in AI context
                      </label>
                    </details>
                  ) : (
                    <button onClick={() => analyze(c.sha)}>
                      Inspect changes · {c.sha.slice(0, 7)}
                    </button>
                  )}
                </div>
              ))}
            <label>
              <input
                type="checkbox"
                checked={event}
                onChange={(e) => toggle(e.target.checked)}
              />
              Sarvam hackathon tags
            </label>
            <button
              className="btn primary full"
              disabled={!note.trim() || secret(note) || note.length > 3000}
              onClick={create}
            >
              {busy === "Drafting"
                ? "Drafting…"
                : live
                  ? "Generate with Sarvam 105B"
                  : "Format draft"}{" "}
              <ArrowRight size={18} />
            </button>
          </fieldset>
        </section>
        <section className="panel editor">
          <h3>
            <SquarePen />
            3. Review and copy
          </h3>
          <div className="row switch">
            <button aria-pressed={!preview} onClick={() => showPreview(false)}>
              Markdown
            </button>
            <button aria-pressed={preview} onClick={() => showPreview(true)}>
              Preview
            </button>
            <small>{draft.length} chars</small>
          </div>
          {preview ? (
            <div className="rendered">
              {draft ? (
                <Markdown
                  skipHtml
                  components={{
                    img: () => null,
                    a: ({ href, children }) =>
                      href?.startsWith("https://") ? (
                        <a href={href} target="_blank" rel="noreferrer">
                          {children}
                        </a>
                      ) : (
                        <span>{children}</span>
                      ),
                  }}
                >
                  {draft}
                </Markdown>
              ) : (
                <p>Generate a draft or write in Markdown to preview it.</p>
              )}
            </div>
          ) : (
            <textarea
              disabled={!!busy}
              id="draft"
              aria-label="Draft"
              placeholder="Your editable post will appear here."
              value={draft}
              onChange={(e) => {
                edit(e.target.value);
                say("");
              }}
            />
          )}
          {(live || savedLanguages.length > 0) && (
            <fieldset disabled={!!busy} className="translation">
              {savedLanguages.length > 0 && (
                <>
                  <div className="edition-tabs">
                    <strong>
                      Editing {book.active ? languages[book.active] : "English"}
                    </strong>
                    {book.active && (
                      <button onClick={() => switchView(null)}>
                        Restore English
                      </button>
                    )}
                    {savedLanguages
                      .filter((id) => id !== book.active)
                      .map((id) => (
                        <button
                          key={id}
                          aria-label={"Open " + languages[id]}
                          onClick={() => switchView(id)}
                        >
                          {languages[id]}
                          {book.copies[id]?.source !== original ? " *" : ""}
                        </button>
                      ))}
                  </div>
                  {book.active &&
                    book.copies[book.active]?.source !== original && (
                      <p role="alert">
                        English has changed. This saved translation uses an
                        earlier draft.
                      </p>
                    )}
                  {!live && <p>Connect Sarvam to create new translations.</p>}
                </>
              )}
              {live && (
                <>
                  <div className="row">
                    <select
                      aria-label="Translate English to"
                      value={language}
                      onChange={(e) => selectLanguage(e.target.value as Target)}
                    >
                      {Object.entries(languages).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn"
                      disabled={!original.trim() || secret(original) || unsafe}
                      onClick={translate}
                    >
                      {busy === "Translating" ? "Translating…" : "Translate"}
                    </button>
                  </div>
                  <p>
                    English → {languages[language as keyof typeof languages]} ·
                    Mayura ·{" "}
                    {segments(original).filter((p) => p.translate).length}{" "}
                    passages · Up to 8 passages of 1,000 characters. Always
                    translated from English.
                  </p>
                </>
              )}
              {book.active && (
                <details>
                  <summary>Compare with original</summary>
                  <p style={{ whiteSpace: "pre-wrap" }}>{original}</p>
                </details>
              )}
            </fieldset>
          )}
          {recorded && (
            <fieldset disabled={!!busy}>
              <Recorded
                valid={
                  draft === recordedDraft &&
                  note === recordedNote &&
                  event &&
                  JSON.stringify(chosen) === JSON.stringify(commits)
                }
                apply={(s) => replace(editions(s))}
                reset={() => {
                  write(recordedNote);
                  choose(commits);
                  list(commits);
                  changeRepo("lechakrawarthy/-ship-ping");
                  toggle(true);
                  replace(editions(recordedDraft));
                }}
              />
            </fieldset>
          )}
          {live && draft.trim() && evidence.trim() && !unsafe && (
            <Review
              key={JSON.stringify([draft, evidence])}
              draft={draft}
              source={evidence}
              disabled={!!busy}
              check={ai.check}
              apply={(s) => {
                replace(revise(book, s));
              }}
            />
          )}
          {live && draft && !unsafe && (
            <Narrator key={draft} text={draft} speak={ai.narrate} />
          )}
          {draft.trim() && !unsafe && !issues.length && (
            <Variants text={draft} />
          )}
          {chosen.length > 0 && draft.trim() && !unsafe && (
            <ShareStory
              key={JSON.stringify([draft, chosen])}
              chosen={chosen}
              draft={draft}
            />
          )}
          {unsafe ? (
            <p role="alert">
              Remove possible credentials from your note or draft.
            </p>
          ) : draft && event ? (
            <p>
              {issues.length ? (
                "Include exactly once: " + issues.join(" ")
              ) : (
                <>
                  <Check size={15} /> All event tags present
                </>
              )}
            </p>
          ) : null}
          <div className="row">
            <button
              className="btn dark"
              onClick={copy}
              disabled={!!busy || unsafe || !draft.trim() || !!issues.length}
            >
              <Copy size={17} /> Copy Markdown
            </button>
            {backup && previous && (
              <button
                disabled={!!busy}
                onClick={() => {
                  replace(backup);
                  say("Restored previous version.");
                }}
              >
                Restore previous
              </button>
            )}
          </div>
          <p role="status">{message}</p>
          {!demo && (
            <button
              disabled={!!busy}
              onClick={() => {
                if (
                  !window.confirm(
                    "Clear your note, drafts, translations and selected commits on this device? Your Radar journal stays intact.",
                  )
                )
                  return;
                try {
                  localStorage.removeItem("ping-v1");
                  location.reload();
                } catch {
                  say("Storage unavailable. Clear site data in your browser.");
                }
              }}
            >
              Clear Studio data
            </button>
          )}
          <Link href={draft && !demo && !unsafe ? "/radar?draft=1" : "/radar"}>
            Ping Radar · Log a published post →
          </Link>
          <a href="https://dev.to/new" target="_blank" rel="noreferrer">
            Open DEV editor ↗
          </a>
        </section>
      </div>
    </main>
  );
}
