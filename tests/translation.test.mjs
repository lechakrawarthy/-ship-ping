import { test } from "node:test";
import assert from "node:assert/strict";
import { translateDraft } from "../lib/translation.ts";
test("only translates prose, preserving code, numbers and the evidence footer", async () => {
  const footer =
    "\n\n## Related commits\n\n- [abc](https://github.com/a/b) subject\n@SarvamAI";
  const original = "Hello `API` 42 @name #event https://example.com" + footer;
  const result = await translateDraft(original, async (s) => {
    assert.equal(s, "Hello");
    return "नमस्ते";
  });
  assert.equal(result, original.replace("Hello", "नमस्ते"));
});
test("rejects oversized input before sending a request", async () => {
  await assert.rejects(
    translateDraft("x".repeat(1001), async () => assert.fail()),
    /short English/,
  );
});
