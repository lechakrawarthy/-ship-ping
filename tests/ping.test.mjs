import { test } from "node:test";
import assert from "node:assert/strict";
import {
  format,
  required,
  repository,
  checkTags,
  secret,
} from "../lib/ping.ts";
test("only public GitHub slugs are accepted", () => {
  assert.equal(
    repository("https://github.com/lechakrawarthy/-ship-ping.git"),
    "lechakrawarthy/-ship-ping",
  );
  for (const invalid of ["abc/..", "a/b/x", "https://example.com/a/b", "a/b?x"])
    assert.equal(repository(invalid), null);
});
test("handles missing, repeated and partial mentions", () => {
  const post = format("Update @SarvamAI", [], true);
  assert.deepEqual(checkTags(post), []);
  assert.deepEqual(checkTags(post + " @sarvamai"), [required[0]]);
  assert.deepEqual(checkTags(post.replace("@SarvamAI", "@SarvamAIs")), [
    required[0],
  ]);
  assert.equal(format("Hello", [], false), "Hello");
});
test("filters common credentials", () =>
  assert.ok(secret("api_key=examplecredential")));
