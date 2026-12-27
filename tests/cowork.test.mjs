import test from "node:test";
import assert from "node:assert/strict";
import { digest, safeJournal } from "../lib/cowork.ts";
import result from "../app/radar/cowork.json" with { type: "json" };
import journal from "../ship-ping.json" with { type: "json" };
test("Cowork requires the original URLs, once each", () => {
  const selected = journal.filter((e) =>
    result.shipped.some((s) => s.url === e.url),
  );
  const raw = JSON.stringify(result);
  assert.match(digest(raw, selected), /Planned · Review/);
  assert.throws(() => digest(raw.replace("github.com", "other.com"), selected));
  assert.throws(() => digest(raw, [...selected, journal.at(-1)]));
  assert.throws(() =>
    digest(raw.replace(result.shipped[0].url, result.shipped[1].url), selected),
  );
});
test("reject stored credentials, embedded email and encoded secrets on export", () => {
  for (const e of [
    { text: "api_key=abcdefghi" },
    { text: "note a@example.com" },
    { url: "https://example.com/a?token%3Dabcdef" },
  ])
    assert.equal(safeJournal([{ ...journal[0], ...e }]), false);
});
