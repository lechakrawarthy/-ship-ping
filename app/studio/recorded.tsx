import session from "../demo/session.json";
import { format } from "../../lib/ping";
export const commits = [
  {
    sha: "934e3d8",
    title:
      "Generate downloadable Bulbul voiceovers from reviewed draft scripts",
    url: "https://github.com/lechakrawarthy/-ship-ping/commit/934e3d8",
  },
  {
    sha: "9b63d4a",
    title:
      "Play chronological build milestones with accessible controls and recorded Bulbul chapters",
    url: "https://github.com/lechakrawarthy/-ship-ping/commit/9b63d4a",
  },
];
export const recordedNote = session.note;
export const recordedDraft = format(
  session.cases.map((c) => c.claim).join(" "),
  commits,
  true,
);
export function Recorded({
  valid,
  apply,
  reset,
}: {
  valid: boolean;
  apply: (s: string) => void;
  reset: () => void;
}) {
  return (
    <div className="proof">
      <strong>Recorded review · No live requests</strong>
      {valid ? (
        <>
          <p>
            Open a claim to see the evidence picked by the author. Prism scored
            each claim against the combined note and commits.
          </p>
          {session.cases.map(({ claim, expected, yes }, i) => (
            <details key={claim} className="record-line">
              <summary>
                <span>
                  {expected ? "Supported" : "Review"} · {(yes * 100).toFixed(1)}
                  %
                </span>{" "}
                {claim}
              </summary>
              {i < 2 ? (
                <a href={commits[i].url} target="_blank" rel="noreferrer">
                  {commits[i].title} ↗
                </a>
              ) : i === 4 || i === 3 ? (
                <blockquote>
                  {session.note.split(". ")[1]}{" "}
                  {i === 3 &&
                    "This is a plan. No completed test is documented."}
                </blockquote>
              ) : (
                <p>No matching evidence in the note or selected commits.</p>
              )}
            </details>
          ))}
          <p>
            <b>Gemma 4 suggestion</b>
          </p>
          <blockquote>{session.edit}</blockquote>
          <button
            className="btn dark"
            onClick={() => apply(format(session.edit, commits, true))}
          >
            Use recorded edit
          </button>
        </>
      ) : (
        <>
          <p>
            The inputs changed. Recorded scores only apply to the original
            example. Your edits have not been checked.
          </p>
          <button onClick={reset}>Reset recorded example</button>
        </>
      )}
    </div>
  );
}
