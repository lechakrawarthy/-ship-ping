import { test } from "node:test";
import assert from "node:assert/strict";
import { chapters, narration, audioRequest } from "../lib/replay.ts";
test("chronological replay preserves same-day order and leaves input intact", () => {
  const rows = [
    { date: "2026-12-26" },
    { date: "2026-12-25", id: 1 },
    { date: "2026-12-25", id: 2 },
  ];
  assert.deepEqual(chapters(rows), [rows[1], rows[2], rows[0]]);
  assert.equal(rows[0].date, "2026-12-26");
});
test("narrate prose without reading tags or commit metadata", () => {
  const script = narration(
    "[ship]ping started [here](https://example.com). @SarvamAI #SarvamYearEndHackathon\n## Related commits\nsecret",
  );
  assert.equal(script, "Ship Ping started here.");
  assert.equal(JSON.parse(audioRequest(script)).model, "bulbul:v3");
});
