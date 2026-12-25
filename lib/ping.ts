export const required = [
  "@SarvamAI",
  "@SarvamForDevs",
  "#SarvamYearEndHackathon",
];
export function checkTags(text: string) {
  const tokens = text.toLowerCase().split(/[^a-z0-9_@#]+/);
  return required.filter(
    (tag) => tokens.filter((x) => x === tag.toLowerCase()).length !== 1,
  );
}
export function secret(s: string) {
  return /(?:gh[pousr]_|github_pat_|sk-|AKIA)[\w-]{12,}|-----BEGIN .*PRIVATE KEY|(?:password|api[_-]?key|token)\s*[:=]\s*\S{5,}/i.test(
    s,
  );
}
export function repository(value: string) {
  const slug = value
    .trim()
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/, "");
  return /^[a-z\d-]{1,39}\/[\w.-]{1,100}$/i.test(slug) &&
    !slug.endsWith("/.") &&
    !slug.endsWith("/..")
    ? slug
    : null;
}
export type Change = { sha: string; title: string; url: string };
export function format(note: string, changes: Change[], event: boolean) {
  return [
    note.trim(),
    changes.length
      ? "## Related commits\n\n" +
        changes
          .map(
            (c) =>
              "- [" +
              c.sha.slice(0, 7) +
              "](" +
              c.url +
              ") " +
              c.title.replace(/[<>[\]*_`]/g, ""),
          )
          .join("\n")
      : "",
    event
      ? required
          .filter((tag) => !note.toLowerCase().includes(tag.toLowerCase()))
          .join(" ")
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
