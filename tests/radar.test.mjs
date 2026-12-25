import { test } from "node:test";
import assert from "node:assert/strict";
import { day, scores, canonical, shared, parseJournal } from "../lib/radar.ts";
test("IST rollover keeps approved points and published streak but releases daily slots", () => {
  const date = "2026-12-25";
  const rows = [
    ...Array(6).fill({ date, status: "Approved" }),
    { date: "2026-12-26", status: "Pending" },
  ];
  assert.deepEqual(scores(rows, day(new Date("2026-12-25T18:29:59Z"))), {
    left: 0,
    points: 20,
    streak: 1,
  });
  assert.deepEqual(scores(rows, day(new Date("2026-12-25T18:30:00Z"))), {
    left: 4,
    points: 20,
    streak: 2,
  });
});
test("journal exports omit private posts and review states", () => {
  const url = "https://dev.to/example/launch";
  const row = { date: "2026-12-26", url, text: "Launch" };
  assert.equal(canonical(url + "/?utm_source=abc#top"), url);
  assert.deepEqual(
    shared([
      { ...row, share: true, status: "Pending" },
      { ...row, share: false },
    ]),
    [row],
  );
  assert.throws(() => parseJournal([{ ...row, url: "javascript:alert(1)" }]));
});
