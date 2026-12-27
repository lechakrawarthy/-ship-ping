import { test } from "node:test";
import assert from "node:assert/strict";
import { parts, reviewBody, readReview } from "../lib/review.ts";
test("Prism separates sentences and excludes the commit footer", () => {
  const draft = "Shipped. 3.5 times faster?\n\n## Related commits\n\n- source";
  assert.deepEqual(parts(draft).lines, ["Shipped.", "3.5 times faster?"]);
  assert.equal(
    Object.keys(
      JSON.parse(reviewBody({ source: "Shipped", draft }, false)).questions,
    ).length,
    2,
  );
  assert.throws(() =>
    readReview({ answers: { line0: { noul: 0.9 } } }, draft, false),
  );
  assert.equal(
    readReview(
      { answers: { line0: { noul: 1 }, line1: { noul: 0 } } },
      draft,
      false,
    ),
    "[1,0]",
  );
});
test("Reject unsafe sources, code rewrites and truncated edits", () => {
  assert.throws(() =>
    reviewBody({ source: "token=12345678", draft: "ok" }, false),
  );
  assert.throws(() =>
    reviewBody({ source: "v1", draft: "Read https://example.com" }, true),
  );
  assert.throws(() =>
    readReview(
      {
        choices: [{ finish_reason: "length", message: { content: "partial" } }],
      },
      "hello",
      true,
    ),
  );
});
