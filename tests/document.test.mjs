import { test } from "node:test";
import assert from "node:assert/strict";
import { extractScreenshot } from "../lib/document.ts";
test("a screenshot returns only visible text, never the signed source URL", async () => {
  const img = new Blob(["fixture"], { type: "image/png" });
  const queue = [
    { job_id: "one" },
    { status: "completed" },
    {
      documents: [
        {
          source_file: { url: "private" },
          pages: [
            {
              blocks: [
                { text: "Review" },
                { text: "draft" },
                { layout_tag: "image", text: "generated description" },
              ],
            },
          ],
        },
      ],
    },
  ];
  assert.equal(
    await extractScreenshot(img, async () => queue.shift()),
    "Review\ndraft",
  );
  await assert.rejects(
    extractScreenshot(img, async () => ({ job_id: "../escape" })),
  );
  await assert.rejects(extractScreenshot(new Blob([]), async () => {}));
});
