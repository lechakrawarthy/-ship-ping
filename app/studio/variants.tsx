import { useState } from "react";
import { platforms, variants } from "../../lib/formats";
export function Variants({ text }: { text: string }) {
  const [tab, select] = useState<(typeof platforms)[number]>("LinkedIn");
  const [message, say] = useState("");
  return (
    <details className="narrator">
      <summary>Adapt for LinkedIn or X</summary>
      <div className="row switch">
        {platforms.map((p) => (
          <button
            key={p}
            aria-pressed={p === tab}
            onClick={() => {
              select(p);
              say("");
            }}
          >
            {p}
          </button>
        ))}
      </div>
      <p>
        {tab === "LinkedIn"
          ? "Plain text with source links."
          : "Commit list omitted. Counts are estimates. Check length in X before posting."}
      </p>
      {variants(text, tab).map((part, i) => {
        const limit = tab === "LinkedIn" ? 3000 : 280;
        const length = Array.from(part).length;
        return (
          <div key={i}>
            <textarea
              aria-label={"Version " + (i + 1)}
              readOnly
              rows={5}
              value={part}
              onFocus={(e) => e.target.select()}
            />
            <div className="row">
              <button
                className="btn"
                disabled={length > limit}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(part);
                    say("Copied version " + (i + 1));
                  } catch {
                    say("Select the text and copy it manually.");
                  }
                }}
              >
                Copy {i + 1}
              </button>
              <small>
                {length}/{limit} {length > limit ? "· Shorten the draft" : ""}
              </small>
            </div>
          </div>
        );
      })}
      <p role="status">{message}</p>
    </details>
  );
}
