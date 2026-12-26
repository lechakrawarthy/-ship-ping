import { useState } from "react";
import { Headphones } from "lucide-react";
import { secret } from "../../lib/ping";
import { narration } from "../../lib/replay";
export function Narrator({
  text,
  speak,
}: {
  text: string;
  speak: (script: string) => Promise<string>;
}) {
  const [script, write] = useState(() => narration(text));
  const [url, setUrl] = useState("");
  const [busy, set] = useState(false);
  const [message, say] = useState("");
  async function generate() {
    set(true);
    say("");
    try {
      const data = await speak(script);
      if (!data?.startsWith("UklGR")) throw Error("No WAV audio returned.");
      setUrl("data:audio/wav;base64," + data);
    } catch (e) {
      say(e instanceof Error ? e.message : "Narration unavailable.");
    } finally {
      set(false);
    }
  }
  return (
    <details className="narrator">
      <summary>
        <Headphones size={16} /> Narrate with Bulbul
      </summary>
      <p>
        Review the English script. Generating sends it to Sarvam and uses
        credits.
      </p>
      <textarea
        aria-label="Narration script"
        value={script}
        disabled={busy}
        onChange={(e) => {
          write(e.target.value);
          setUrl("");
        }}
        rows={4}
      />
      <div className="row">
        <button
          className="btn dark"
          onClick={generate}
          disabled={
            busy || !script.trim() || script.length > 1200 || secret(script)
          }
        >
          {busy ? "Recording…" : "Generate audio"}
        </button>
        <small>{script.length}/1200</small>
      </div>
      <p role="status">{message}</p>
      {url && (
        <>
          <audio aria-label="Bulbul preview" controls src={url} />
          <a href={url} download="ship-ping.wav">
            Download WAV
          </a>
        </>
      )}
    </details>
  );
}
