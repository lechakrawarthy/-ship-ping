export function answers(transcript: unknown) {
  if (
    !transcript ||
    typeof transcript !== "object" ||
    !("messages" in transcript) ||
    !Array.isArray(transcript.messages)
  )
    throw Error("Expected a Voice Agents transcript with messages.");
  const text = transcript.messages
    .flatMap((turn) =>
      turn?.role === "user" && typeof turn.content === "string"
        ? [turn.content.trim()]
        : [],
    )
    .filter(Boolean)
    .join("\n");
  if (!text) throw Error("No speaker answers found.");
  return text;
}
export async function interview(file: File) {
  if (file.size > 1024 * 1024)
    throw Error("Choose a JSON transcript under 1 MB.");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw Error("Choose a valid JSON transcript.");
  }
  return answers(data);
}
