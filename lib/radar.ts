export const stages = ["Published", "Pending", "Approved", "Rejected"] as const;
export type Entry = {
  id: string;
  date: string;
  text: string;
  url: string;
  status: (typeof stages)[number];
  share: boolean;
};
export function day(time = new Date()) {
  return new Date(+time + 330 * 60000).toISOString().slice(0, 10);
}
export function canonical(input: string) {
  try {
    const url = new URL(input);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !url.pathname.slice(1)
    )
      return "";
    url.hash = "";
    for (const k of [...url.searchParams.keys()])
      if (/^utm_/i.test(k)) url.searchParams.delete(k);
    return url.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}
export function scores(entries: Entry[], today = day()) {
  const days = new Map<string, number>();
  let reserved = 0;
  for (const e of entries) {
    if (e.status === "Approved") days.set(e.date, (days.get(e.date) || 0) + 1);
    if (e.date === today && ["Pending", "Approved"].includes(e.status))
      reserved++;
  }
  const active = new Set(entries.map((e) => e.date));
  if (!today) return { streak: 0, left: 5, points: 0 };
  const cursor = new Date(today + "T12:00:00Z");
  const back = () => cursor.setUTCDate(cursor.getUTCDate() - 1);
  if (!active.has(today)) back();
  let streak = 0;
  while (active.has(day(cursor))) {
    streak++;
    back();
  }
  return {
    streak,
    left: Math.max(0, 5 - reserved),
    points: Array.from(days.values()).reduce(
      (n, count) => n + 4 * Math.min(5, count),
      0,
    ),
  };
}
export function shared(entries: Entry[]) {
  return entries
    .filter((e) => e.share)
    .map(({ date, text, url }) => ({ date, text, url }));
}
export type PublicEntry = ReturnType<typeof shared>[number];
export function parseJournal(value: unknown): PublicEntry[] {
  if (!Array.isArray(value) || value.length > 100)
    throw Error("Invalid journal");
  return value.map((e) => {
    if (
      !e ||
      typeof e.text !== "string" ||
      e.text.length > 6000 ||
      typeof e.url !== "string" ||
      !canonical(e.url) ||
      typeof e.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(e.date)
    )
      throw Error("Invalid entry");
    return { date: e.date, text: e.text, url: canonical(e.url) };
  });
}
