import { required } from "./ping.ts";
export const platforms = ["LinkedIn", "X post", "X thread"] as const;
export function variants(text: string, platform: (typeof platforms)[number]) {
  const plain = text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1 $2")
    .replace(/^#+\s+/gm, "")
    .replace(/\*\*|`/g, "")
    .trim();
  if (platform === "LinkedIn") return [plain];
  const tags = required.filter((t) => plain.includes(t));
  const content = tags
    .reduce((s, t) => s.replace(t, ""), plain.split("Related commits\n")[0])
    .trim();
  const footer = tags.join(" ");
  if (platform === "X post")
    return [[content, footer].filter(Boolean).join("\n\n")];
  const parts: string[] = [];
  let chunk = "";
  for (const word of content.split(/\s+/)) {
    const next = [chunk, word].filter(Boolean).join(" ");
    if (chunk && Array.from(next).length > 255) {
      parts.push(chunk);
      chunk = word;
    } else chunk = next;
  }
  if (chunk) parts.push(chunk);
  if (footer) {
    if (parts.length && Array.from(parts.at(-1) + " " + footer).length <= 255)
      parts[parts.length - 1] += "\n\n" + footer;
    else parts.push(footer);
  }
  return parts.map((s, i) =>
    parts.length > 1 ? i + 1 + "/" + parts.length + " " + s : s,
  );
}
