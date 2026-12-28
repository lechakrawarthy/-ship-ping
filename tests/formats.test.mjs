import { test } from "node:test";
import assert from "node:assert/strict";
import twitter from "twitter-text";
import {
  LIMITS,
  MAX_PARTS,
  linkedInLength,
  measure,
  platforms,
  threadsLength,
  variants,
  xMeasure,
} from "../lib/formats.ts";
import { checkTags, required } from "../lib/ping.ts";

const TAGS = required.join(" ");
const COMMITS =
  "## Related commits\n\n- [c77df2b](https://github.com/lechakrawarthy/-ship-ping/commit/c77df2b) prd,inital plan";

function longNote(words) {
  return (
    Array.from({ length: words }, (_, i) => "word" + i).join(" ") +
    "\n\n" +
    COMMITS +
    "\n\n" +
    TAGS
  );
}

function withoutPrefix(part) {
  return part.replace(/^\d+\/\d+ /, "");
}

function occurrences(text, token) {
  return text.split(token).length - 1;
}

test("platform list, limits and parser setup match the studio contract", () => {
  assert.deepEqual([...platforms], ["LinkedIn", "X", "X thread", "Threads"]);
  assert.deepEqual(
    { ...LIMITS },
    { LinkedIn: 3000, X: 280, "X thread": 280, Threads: 500 },
  );
  assert.equal(MAX_PARTS, 25);
  assert.equal(typeof twitter.parseTweet, "function");
  assert.equal(twitter.parseTweet("a".repeat(280)).valid, true);
  assert.equal(twitter.parseTweet("a".repeat(281)).valid, false);
});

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

test("X single post keeps commit evidence and reports the weighted count honestly", () => {
  const source = longNote(60);
  const [post] = variants(source, "X");
  assert.equal(variants(source, "X").length, 1);
  assert.match(post, /https:\/\/github\.com\/lechakrawarthy\/-ship-ping\/commit\/c77df2b/);
  assert.match(post, /Related commits/);
  assert.equal(occurrences(post, TAGS), 1);
  const counted = xMeasure(post);
  assert.equal(counted.limit, 280);
  assert.ok(counted.length > 280, "fixture should exceed X's limit");
  assert.equal(counted.ok, false);
  assert.equal(counted.valid, false);
  assert.equal(counted.length, twitter.parseTweet(post).weightedLength);
  assert.equal(checkTags(post).length, 0);
});

test("LinkedIn keeps everything in one plain-text post under 3,000 characters", () => {
  const source = longNote(150);
  const parts = variants(source, "LinkedIn");
  assert.equal(parts.length, 1);
  const [post] = parts;
  assert.ok(linkedInLength(post) <= 3000);
  assert.equal(measure("LinkedIn", post).ok, true);
  assert.match(post, /word149/);
  assert.match(post, /c77df2b https:\/\/github\.com\/lechakrawarthy\/-ship-ping\/commit\/c77df2b prd,inital plan/);
  assert.ok(post.endsWith(TAGS));
  assert.equal(checkTags(post).length, 0);
  assert.equal(occurrences(post, TAGS), 1);
});

test("X weighted counting uses twitter-text for emoji, URLs and edge cases", () => {
  assert.equal(xMeasure("a".repeat(280)).ok, true);
  assert.equal(xMeasure("a".repeat(280)).length, 280);
  assert.equal(xMeasure("a".repeat(281)).ok, false);
  assert.equal(xMeasure("a".repeat(281)).length, 281);
  assert.equal(xMeasure("😀".repeat(140)).length, 280);
  assert.equal(xMeasure("😀".repeat(140)).ok, true);
  assert.equal(xMeasure("😀".repeat(141)).length, 282);
  assert.equal(xMeasure("😀".repeat(141)).ok, false);

  assert.equal(xMeasure("https://example.com/" + "a".repeat(100)).length, 23);
  assert.equal(xMeasure("Read https://example.com/" + "a".repeat(100)).length, 28);

  assert.equal(xMeasure("").length, 0);
  assert.equal(xMeasure("").ok, false);
  assert.equal(xMeasure("").valid, true);
  assert.equal(xMeasure("   ").ok, false);
  assert.equal(measure("X", "   ").ok, false);
});

test("LinkedIn counts code points rather than UTF-16 length", () => {
  assert.equal(linkedInLength("😀"), 1);
  assert.equal("😀".length, 2);
  assert.equal(linkedInLength("😀".repeat(3000)), 3000);
  assert.equal(measure("LinkedIn", "😀".repeat(3000)).ok, true);
  assert.equal(measure("LinkedIn", "😀".repeat(3001)).ok, false);
  assert.equal(measure("LinkedIn", "😀".repeat(3001)).length, 3001);
  assert.equal(measure("LinkedIn", "   ").ok, false);
});

test("Threads counts one per grapheme and emoji as UTF-8 bytes", () => {
  assert.equal(threadsLength("hello"), 5);
  assert.equal(threadsLength("😀"), 4);
  assert.equal(threadsLength("😀".repeat(10)), 40);
  assert.equal(threadsLength("你好"), 2);
  assert.equal(threadsLength("é"), 1);
  assert.equal(threadsLength("👨‍👩‍👧‍👦"), 25);
  assert.equal(threadsLength("🇮🇳"), 8);
  assert.equal(threadsLength("1️⃣"), 7);

  assert.equal(measure("Threads", "a".repeat(500)).ok, true);
  assert.equal(measure("Threads", "a".repeat(501)).ok, false);
  assert.equal(measure("Threads", "😀".repeat(125)).length, 500);
  assert.equal(measure("Threads", "😀".repeat(125)).ok, true);
  assert.equal(measure("Threads", "😀".repeat(126)).length, 504);
  assert.equal(measure("Threads", "😀".repeat(126)).ok, false);
  assert.equal(measure("Threads", "   ").ok, false);
});

test("X thread splits long prose into valid connected replies without losing words or evidence", () => {
  const source = longNote(70);
  const parts = variants(source, "X thread");
  assert.ok(parts.length >= 3);

  parts.forEach((part, i) => {
    const parsed = twitter.parseTweet(part);
    const counted = xMeasure(part);
    assert.ok(part.startsWith(i + 1 + "/" + parts.length + " "));
    assert.equal(counted.length, parsed.weightedLength);
    assert.equal(parsed.valid, true, "part " + (i + 1) + " should be valid");
    assert.equal(counted.ok, true, "part " + (i + 1) + " should fit");
    assert.ok(counted.length <= 280);
    assert.ok(part.trim().length > 0);
  });

  const joined = parts.join("\n");
  assert.equal(checkTags(joined).length, 0);
  assert.equal(occurrences(joined, TAGS), 1);
  assert.ok(parts.at(-1).endsWith(TAGS));

  const plain = parts.map(withoutPrefix).join(" ");
  assert.deepEqual(
    plain.match(/\bword\d+\b/g),
    Array.from({ length: 70 }, (_, i) => "word" + i),
  );
  assert.match(
    plain,
    /https:\/\/github\.com\/lechakrawarthy\/-ship-ping\/commit\/c77df2b/,
  );
  assert.match(plain, /Related commits/);
});

test("X thread breaks a single oversized token at grapheme boundaries", () => {
  const body = "x".repeat(700);
  const parts = variants(body + "\n\n" + TAGS, "X thread");
  assert.ok(parts.length >= 3);
  for (const [i, part] of parts.entries()) {
    assert.ok(part.startsWith(i + 1 + "/" + parts.length + " "));
    assert.equal(xMeasure(part).ok, true, "part " + (i + 1));
  }
  const plain = parts.map(withoutPrefix).join("");
  assert.ok(plain.startsWith(body));
  assert.ok(plain.endsWith(TAGS));
  assert.equal(occurrences(parts.join("\n"), TAGS), 1);
});

test("X thread keeps emoji sequences intact and within weighted limits", () => {
  const body = "Hi ".repeat(1) + "😀".repeat(200);
  const parts = variants(body + "\n\n" + TAGS, "X thread");
  assert.ok(parts.length >= 3);
  for (const [i, part] of parts.entries()) {
    assert.equal(xMeasure(part).ok, true, "part " + (i + 1));
    assert.ok(part.startsWith(i + 1 + "/" + parts.length + " "));
  }
  const emoji = parts.map(withoutPrefix).join("").match(/😀/gu) || [];
  assert.equal(emoji.length, 200);
  assert.equal(occurrences(parts.join("\n"), TAGS), 1);
});

test("Threads splits long prose into a connected chain within 500 characters per post", () => {
  const source = longNote(180);
  const parts = variants(source, "Threads");
  assert.ok(parts.length >= 2 && parts.length <= 5);

  parts.forEach((part, i) => {
    const counted = measure("Threads", part);
    assert.ok(part.startsWith(i + 1 + "/" + parts.length + " "));
    assert.equal(threadsLength(part), Array.from(part).length);
    assert.equal(counted.ok, true, "part " + (i + 1) + " should fit");
    assert.ok(counted.length <= 500);
    assert.ok(part.trim().length > 0);
  });

  const joined = parts.join("\n");
  assert.equal(checkTags(joined).length, 0);
  assert.equal(occurrences(joined, TAGS), 1);
  assert.ok(parts.at(-1).endsWith(TAGS));

  const plain = parts.map(withoutPrefix).join(" ");
  assert.deepEqual(
    plain.match(/\bword\d+\b/g),
    Array.from({ length: 180 }, (_, i) => "word" + i),
  );
  assert.match(
    plain,
    /https:\/\/github\.com\/lechakrawarthy\/-ship-ping\/commit\/c77df2b/,
  );
});

test("Threads hard-splits an oversized token and counts emoji as bytes", () => {
  const body = "z".repeat(1200);
  const parts = variants(body + "\n\n" + TAGS, "Threads");
  assert.ok(parts.length >= 3);
  for (const [i, part] of parts.entries()) {
    assert.ok(part.startsWith(i + 1 + "/" + parts.length + " "));
    assert.equal(measure("Threads", part).ok, true, "part " + (i + 1));
  }
  const plain = parts.map(withoutPrefix).join("");
  assert.ok(plain.startsWith(body));
  assert.ok(plain.endsWith(TAGS));

  const emojiParts = variants("😀".repeat(260) + "\n\n" + TAGS, "Threads");
  assert.ok(emojiParts.length >= 3);
  for (const [i, part] of emojiParts.entries()) {
    assert.ok(part.startsWith(i + 1 + "/" + emojiParts.length + " "));
    assert.ok(measure("Threads", part).length <= 500);
  }
  const emoji = emojiParts.map(withoutPrefix).join("").match(/😀/gu) || [];
  assert.equal(emoji.length, 260);
  assert.equal(occurrences(emojiParts.join("\n"), TAGS), 1);
});

test("short drafts stay single posts with no thread prefix on every platform", () => {
  const source = "Short update with a clean closing line.\n\n" + TAGS;
  for (const platform of platforms) {
    const parts = variants(source, platform);
    assert.equal(parts.length, 1, platform);
    assert.equal(parts[0].includes("1/1 "), false, platform);
    assert.equal(parts[0], source, platform);
    assert.equal(measure(platform, parts[0]).ok, true, platform);
    assert.equal(checkTags(parts[0]).length, 0, platform);
  }
});

test("event tags are collected from anywhere in the draft and appended once to every variant", () => {
  const source =
    "Hello #SarvamYearEndHackathon world. Thanks @SarvamAI and @SarvamForDevs!\n\n" +
    COMMITS;
  for (const platform of platforms) {
    const parts = variants(source, platform);
    const joined = parts.join("\n");
    for (const tag of required) {
      assert.equal(occurrences(joined, tag), 1, platform + " " + tag);
    }
    assert.ok(joined.endsWith(TAGS), platform);
    assert.equal(checkTags(joined).length, 0, platform);
    assert.match(joined, /Hello world\. Thanks and !/, platform);
    assert.match(joined, /https:\/\/github\.com\/lechakrawarthy\/-ship-ping\/commit\/c77df2b/, platform);
  }
});

test("markdown headings, bold, inline code and links are cleaned for plain-text variants", () => {
  const source =
    "## What shipped\n\n**Bold** and `code` with a [README](https://example.com/readme).\n\n" +
    COMMITS +
    "\n\n" +
    TAGS;
  const [post] = variants(source, "LinkedIn");
  assert.match(post, /^What shipped\n\nBold and code with a README https:\/\/example\.com\/readme\./);
  assert.equal(/\*\*|`/.test(post), false);
  assert.equal(post.includes("## "), false);
  assert.equal(post.includes("- [c77df2b]"), false);
  assert.equal(checkTags(post).length, 0);
});

test("a draft without an event tag still round-trips through variants until checked", () => {
  const source = "No tags in this draft.\n\n" + COMMITS;
  const [post] = variants(source, "X");
  assert.equal(post.includes("@SarvamAI"), false);
  assert.equal(checkTags(post).length, 3);
  assert.match(post, /No tags in this draft\./);
  assert.match(post, /commit\/c77df2b/);
});

test("platform text preserves Markdown link destinations and removes formatting", () => {
  const source =
    "## Release\n\n*Shipped* **the fix** and `a test`. See [details][commit].\n\n" +
    "[commit]: https://github.com/example/project/commit/abc123\n\n" +
    TAGS;
  for (const platform of platforms) {
    const text = variants(source, platform).join("\n");
    assert.match(text, /Shipped the fix and a test/);
    assert.match(text, /details https:\/\/github\.com\/example\/project\/commit\/abc123/);
    assert.doesNotMatch(text, /\*|\[details\]|\[commit\]/);
  }
});
