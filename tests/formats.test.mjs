import { test } from "node:test";
import assert from "node:assert/strict";
import { variants } from "../lib/formats.ts";
test("thread retains event tags and prose, LinkedIn keeps evidence links", () => {
  const body = "The editor works. ".repeat(40).trim();
  const source =
    body +
    "\n\n## Related commits\n[abc](https://example.com)\n@SarvamAI @SarvamForDevs #SarvamYearEndHackathon";
  const posts = variants(source, "X thread");
  assert.ok(posts.every((p) => p.length <= 280));
  assert.equal(posts.join(" ").match(/editor/g).length, 40);
  assert.match(posts.at(-1), /#SarvamYearEndHackathon/);
  assert.match(variants(source, "LinkedIn")[0], /abc https:/);
});
