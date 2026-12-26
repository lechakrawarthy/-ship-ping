import { useState } from "react";
import { secret } from "../../lib/ping";
export function Screenshot({
  read,
  append,
  space,
}: {
  read: (f: File) => Promise<string>;
  append: (s: string) => void;
  space: number;
}) {
  const [file, pick] = useState<File>();
  const [text, edit] = useState("");
  const [busy, set] = useState(false);
  const [message, say] = useState("");
  async function scan() {
    if (!file) return;
    say("");
    set(true);
    try {
      edit(await read(file));
    } catch (e) {
      say(e instanceof Error ? e.message : "Image unavailable.");
    } finally {
      set(false);
    }
  }
  return (
    <details className="proof">
      <summary>Import a screenshot</summary>
      <p>
        Crop out secrets first. Read sends one English PNG or JPEG (up to 4 MB)
        to Sarvam Document AI.
      </p>
      <input
        aria-label="Screenshot"
        type="file"
        accept="image/jpeg,image/png"
        disabled={busy}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          edit("");
          say("");
        }}
      />
      <button className="btn" disabled={!file || busy} onClick={scan}>
        {busy ? "Reading…" : "Read screenshot"}
      </button>
      {text && (
        <>
          <textarea
            aria-label="Review extracted text"
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
          <p>
            {secret(text)
              ? "Remove possible credentials."
              : text.length > space
                ? "Shorten to " + Math.max(0, space) + " characters."
                : "Keep only relevant lines."}
          </p>
          <button
            className="btn dark"
            disabled={
              busy || !text.trim() || secret(text) || text.length > space
            }
            onClick={() => {
              append(text.trim());
              edit("");
              say("Added to your note.");
            }}
          >
            Add to note
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
