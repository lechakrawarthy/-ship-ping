import { languages } from "./translation.ts";
export type Target = keyof typeof languages;
type Copy = { text: string; source: string };
export type Editions = {
  english: string;
  active: Target | null;
  copies: Partial<Record<Target, Copy>>;
};
export function editions(english: string): Editions {
  return { english, active: null, copies: {} };
}
export function current(book: Editions) {
  return book.active ? book.copies[book.active]!.text : book.english;
}
export function revise(book: Editions, text: string): Editions {
  const id = book.active;
  return id
    ? {
        ...book,
        copies: { ...book.copies, [id]: { ...book.copies[id], text } },
      }
    : { ...book, english: text };
}
export function restore(value: unknown, fallback: string): Editions {
  if (!value || typeof value !== "object") return editions(fallback);
  const { english, active, copies } = value as Editions;
  if (typeof english !== "string" || !copies || typeof copies !== "object")
    return editions(fallback);
  const book = editions(english);
  for (const id of Object.keys(languages) as Target[]) {
    const copy = copies[id];
    if (typeof copy?.text === "string" && typeof copy.source === "string")
      book.copies[id] = { text: copy.text, source: copy.source };
  }
  if (active && Object.hasOwn(book.copies, active)) book.active = active;
  return current(book) === fallback ? book : editions(fallback);
}
