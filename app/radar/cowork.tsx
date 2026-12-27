import { useState } from "react";
import { brief, digest } from "../../lib/cowork";
import type { PublicEntry } from "../../lib/radar";
import sample from "./cowork.json";
import journal from "../../ship-ping.json";
const demo = journal.filter((e) =>
  sample.shipped.some((item) => item.url === e.url),
);
export function Cowork({ entries }: { entries: PublicEntry[] }) {
  const [raw, type] = useState(""),
    [draft, edit] = useState(""),
    [status, say] = useState("");
  function read(input: string, sources: PublicEntry[]) {
    try {
      edit(digest(input, sources));
      say("Source URLs match. Review claims and wording before copying.");
    } catch (e) {
      edit("");
      say(e instanceof Error ? e.message : "Invalid response.");
    }
  }
  return (
    <details className="proof" id="cowork">
      <summary>Write a recap with Indus Cowork</summary>
      <p>
        Try the recorded Dec 28 response from two public journal entries. No key
        required.
      </p>
      <button
        className="btn"
        onClick={() => {
          type("");
          read(JSON.stringify(sample), demo);
        }}
      >
        Try Cowork example
      </button>
      {entries.length ? (
        <>
          <p>
            For your own recap, review this brief and paste it into{" "}
            <a
              href="https://indus.sarvam.ai/indus"
              target="_blank"
              rel="noreferrer"
            >
              Indus Cowork
            </a>
            . Return with the JSON response. Nothing is sent automatically.
          </p>
          <textarea
            readOnly
            aria-label="Cowork brief"
            value={brief(entries)}
            onFocus={(e) => e.target.select()}
          />
          <textarea
            placeholder="Paste the JSON response"
            aria-label="Cowork response"
            value={raw}
            onChange={(e) => {
              type(e.target.value);
              edit("");
              say("");
            }}
          />
          <button className="btn" onClick={() => read(raw, entries)}>
            Validate sources
          </button>
        </>
      ) : (
        <p>Select public journal entries above to prepare your own brief.</p>
      )}
      <p role="status">{status}</p>
      {draft && (
        <>
          <textarea
            rows={10}
            aria-label="Editable recap"
            value={draft}
            onChange={(e) => {
              edit(e.target.value);
              say("Edited locally. Recheck links before sharing.");
            }}
          />
          <button
            className="btn dark"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                say("Copied your recap.");
              } catch {
                say("Select the recap and copy manually.");
              }
            }}
          >
            Copy recap
          </button>
        </>
      )}
    </details>
  );
}
