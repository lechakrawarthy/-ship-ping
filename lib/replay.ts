import type { PublicEntry } from "./radar";
export function chapters(entries: PublicEntry[]) {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date));
}
export function narration(text: string) {
  return text
    .split("## Related commits")[0]
    .replace(/\[ship\]ping/gi, "Ship Ping")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+|[@#][\w-]+|[*_`#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export const audioRequest = (text: string) =>
  JSON.stringify({
    text,
    target_language_code: "en-IN",
    model: "bulbul:v3",
    speaker: "shubh",
    speech_sample_rate: 24000,
    output_audio_codec: "wav",
  });
