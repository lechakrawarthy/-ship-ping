import { useState } from "react";
import { parts, type ReviewInput } from "../../lib/review";
import { ShieldCheck } from "lucide-react";
export function Review({
  source,
  draft,
  check,
  apply,
  disabled,
}: {
  source: string;
  draft: string;
  check: (i: ReviewInput, r: boolean) => Promise<string>;
  apply: (s: string) => void;
  disabled: boolean;
}) {
  const [scores, score] = useState<number[]>([]);
  const [proposal, propose] = useState("");
  const [busy, set] = useState("");
  const [message, say] = useState("");
  const { lines, footer } = parts(draft);
  async function run(rewrite: boolean) {
    set(rewrite ? "Editing…" : "Checking…");
    say("");
    try {
      const result = await check({ source, draft }, rewrite);
      if (rewrite) propose(result);
      else score(JSON.parse(result));
    } catch (e) {
      say(e instanceof Error ? e.message : "Review unavailable.");
    } finally {
      set("");
    }
  }
  return (
    <details className="proof">
      <summary>
        <ShieldCheck size={17} /> Check my draft against my note and commits
      </summary>
      <p>
        Prism compares each claim with the text below. It does not search the
        web for plagiarism. Checking sends your note, commit titles and draft to
        Sarvam.
      </p>
      <blockquote>{source}</blockquote>
      <fieldset disabled={disabled || !!busy}>
        <button className="btn" onClick={() => run(false)}>
          Check with Prism
        </button>
        {scores.length > 0 && (
          <>
            <ul>
              {lines.map((line, i) => (
                <li key={i}>
                  <strong className={scores[i] < 0.8 ? "caution" : ""}>
                    {scores[i] < 0.8 ? "Review" : "Supported"} ·{" "}
                    {Math.round(scores[i] * 100)}%
                  </strong>{" "}
                  {line}
                </li>
              ))}
            </ul>
            <button className="btn" onClick={() => run(true)}>
              Suggest edit with Gemma 4
            </button>
          </>
        )}
        {proposal && (
          <>
            <p>{proposal}</p>
            <button
              className="btn dark"
              onClick={() =>
                apply([proposal, footer].filter(Boolean).join("\n\n"))
              }
            >
              Use this edit
            </button>{" "}
            <button onClick={() => propose("")}>Discard</button>
          </>
        )}
      </fieldset>
      <p role="status">{busy || message}</p>
    </details>
  );
}
