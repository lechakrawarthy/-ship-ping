import { test } from "node:test";
import assert from "node:assert/strict";
import { context, summarize } from "../lib/evidence.ts";
test("diff evidence exposes bounded metadata and changed declarations, not source", () => {
  const files = summarize([
    {
      filename: "app/editor.ts",
      status: "modified",
      additions: 3,
      deletions: 1,
      patch:
        '-function before(){}\n+export async function after(){\n+ return "private text"\n+}',
    },
  ]);
  assert.deepEqual(files[0].symbols, ["before", "after"]);
  assert.equal(
    context("Fix editor", files),
    "Fix editor | modified app/editor.ts before after",
  );
  assert.ok(!JSON.stringify(files).includes("private text"));
});
