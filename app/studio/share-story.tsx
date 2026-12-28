import { useState } from "react";
import { parts } from "../../lib/review";
import { readStory } from "../../lib/story";
import type { Change } from "../../lib/ping";
export function ShareStory({
  draft,
  chosen,
}: {
  draft: string;
  chosen: Change[];
}) {
  const [before, explain] = useState("");
  const [after, claim] = useState("");
  const [url, pick] = useState("");
  const [preview, show] = useState(false);
  const [status, say] = useState("");
  const data = encodeURIComponent(JSON.stringify({ before, after, url }));
  const valid = readStory(data);
  const link = "/story#" + data;
  return (
    <details
      className="proof"
      onChange={() => {
        show(false);
        say("");
      }}
    >
      <summary>Share a claim with its commit</summary>
      <p>
        Choose one sentence, redact private details and select the commit
        yourself. The link contains only the two lines and GitHub URL shown
        here. Anyone with it can read them. You cannot revoke copies.
      </p>
      <input
        placeholder="What used to happen?"
        aria-label="Before the change"
        maxLength={260}
        value={before}
        onChange={(e) => explain(e.target.value)}
      />
      <select
        aria-label="Pick a claim"
        value=""
        onChange={(e) => claim(e.target.value)}
      >
        <option value="">Choose a sentence to edit</option>
        {parts(draft).lines.map((line, i) => (
          <option key={i} value={line}>
            {line.slice(0, 70)}
          </option>
        ))}
      </select>
      <textarea
        aria-label="Public claim"
        maxLength={260}
        value={after}
        onChange={(e) => claim(e.target.value)}
      />
      <select
        aria-label="Supporting commit"
        value={url}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">Choose the supporting commit</option>
        {chosen.map((c) => (
          <option key={c.url} value={c.url}>
            {c.sha.slice(0, 7)} · {c.title}
          </option>
        ))}
      </select>
      <p>{url}</p>
      {before && after && url && !valid && (
        <p role="alert">
          Use short text without links, email, phone numbers or credentials.
        </p>
      )}
      <button className="btn" disabled={!valid} onClick={() => show(true)}>
        Preview public link
      </button>
      {valid && preview && (
        <>
          <blockquote>
            {before}
            <br />
            {after}
            <br />
            {url}
          </blockquote>
          <a href={link} target="_blank" rel="noreferrer">
            Open preview ↗
          </a>{" "}
          <button
            className="btn dark"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + link);
                say("Link copied.");
              } catch {
                say("Open the preview and copy the address.");
              }
            }}
          >
            Copy story link
          </button>
        </>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
