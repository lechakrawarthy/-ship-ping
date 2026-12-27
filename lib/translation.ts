export const languages = {
  "hi-IN": "Hindi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "pa-IN": "Punjabi",
  "od-IN": "Odia",
};
export const translateBody = (input: string, target: string) =>
  JSON.stringify({
    model: "mayura:v1",
    source_language_code: "en-IN",
    target_language_code: target,
    input,
  });
// Send only prose. Keep linked evidence, Markdown, handles and literals verbatim.
export function segments(draft: string) {
  const parts = draft.split(
    /(^## Related commits\b[\s\S]*$|\x60\x60\x60[\s\S]*?\x60\x60\x60|\x60[^\x60]*\x60|!?\[[^\]\n]+\]\([^)]*\)|https?:\/\/\S+|[@#][\w-]+|\b\d+(?:[.,:]\d+)*%?|\[ship\]ping|\n+|\*\*|^#+ )/gm,
  );
  return parts.map((s, i) => ({
    s,
    translate: i % 2 === 0 && /[a-z]/i.test(s),
  }));
}
export async function translateDraft(
  draft: string,
  run: (s: string) => Promise<string>,
) {
  const parts = segments(draft);
  if (parts.some((p, i) => i % 2 === 0 && /[\u0900-\u0dff]/u.test(p.s)))
    throw Error(
      "Mayura needs an English source. Restore English or paste the original English draft.",
    );
  const prose = parts.filter((p) => p.translate);
  if (!prose.length || prose.length > 8 || prose.some((p) => p.s.length > 1000))
    throw Error(
      "Use 1–8 short English passages of up to 1,000 characters each.",
    );
  for (const part of prose) {
    const text = await run(part.s.trim());
    if (!text.trim()) throw Error("Empty translation. Original kept.");
    part.s = part.s.replace(part.s.trim(), () => text.trim());
  }
  return parts.map((p) => p.s).join("");
}
