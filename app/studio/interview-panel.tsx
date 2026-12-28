import { useState } from "react";
import example from "./interview.json";
import { answers } from "../../lib/interview";
import { secret } from "../../lib/ping";
export function InterviewPanel({
  space,
  append,
}: {
  space: number;
  append: (s: string) => void;
}) {
  const [value, edit] = useState("");
  const [status, say] = useState("");
  return (
    <details className="proof">
      <summary>Try the Voice Agents interview</summary>
      <p>
        Recorded Chat simulation · Shipping Interview · Dec 28. This example
        used Sarvam’s test chat with scripted answers. No microphone needed.
      </p>
      {example.messages.map((m, i) => (
        <p key={i}>
          <b>{m.role === "user" ? "Builder" : "Agent"}</b> · {m.content}
        </p>
      ))}
      <button
        className="btn"
        onClick={() => {
          edit(answers({ messages: example.messages.slice(2) }));
          say("Consent and interviewer questions excluded.");
        }}
      >
        Use builder answers
      </button>{" "}
      <button
        className="btn"
        onClick={() => {
          edit(example.summary);
          say("Review the agent’s own recap before adding it.");
        }}
      >
        Use agent recap
      </button>
      <p>
        Or paste a consented Call summary from{" "}
        <a
          href="https://indus.sarvam.ai/samvaad/home"
          target="_blank"
          rel="noreferrer"
        >
          Voice Agents
        </a>
        . Remove personal details first.
      </p>
      <textarea
        aria-label="Interview recap"
        value={value}
        onChange={(e) => {
          edit(e.target.value);
          say("");
        }}
      />
      <button
        className="btn dark"
        disabled={!value.trim() || secret(value) || value.length > space}
        onClick={() => {
          append(value.trim());
          edit("");
          say("Added to your note.");
        }}
      >
        Add reviewed interview
      </button>
      <p role="status">
        {secret(value)
          ? "Remove possible credentials."
          : value.length > space
            ? "Shorten your recap to fit the note."
            : status}
      </p>
    </details>
  );
}
