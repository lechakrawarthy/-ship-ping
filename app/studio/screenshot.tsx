import { useState } from "react";
import { secret } from "../../lib/ping";
export function NoteImport({
  interview = false,
  read,
  append,
  space,
}: {
  interview?: boolean;
  read: (f: File) => Promise<string>;
  append: (s: string) => void;
  space: number;
}) {
  const [file, pick] = useState<File>();
  const [text, edit] = useState<string | null>(null);
  const [busy, set] = useState(false);
  const [message, say] = useState("");
  async function scan() {
    if (!file) return;
    say("");
    set(true);
    edit(null);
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
      <summary>
        {interview ? "Import an interview" : "Import a screenshot"}
      </summary>
      <p>
        {interview
          ? "Choose a Sarvam Voice Agents transcript (JSON, up to 1 MB) you have permission to use. Only speaker answers appear. Remove private details before adding them to your saved note."
          : "Crop out secrets first. Read sends one English PNG or JPEG (up to 4 MB) to Sarvam Document AI."}
      </p>
      <input
        aria-label={interview ? "Interview JSON" : "Screenshot"}
        type="file"
        accept={interview ? ".json,application/json" : "image/jpeg,image/png"}
        disabled={busy}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          edit(null);
          say("");
        }}
      />
      <button className="btn" disabled={!file || busy} onClick={scan}>
        {busy ? "Reading…" : interview ? "Read interview" : "Read screenshot"}
      </button>
      {text !== null && (
        <>
          <textarea
            aria-label={interview ? "Review answers" : "Review extracted text"}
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
              edit(null);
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
