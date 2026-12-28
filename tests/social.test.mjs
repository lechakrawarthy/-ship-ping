import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  MAX_COOKIE_BYTES,
  assertCookieSize,
  cookieSize,
  decryptJson,
  encryptJson,
  oauthAad,
  resumeAad,
  socialAad,
  tokenKey,
} from "../lib/social/vault.ts";
import {
  getConfig,
  isSocialPlatform,
  resolveRedirectUri,
  SOCIAL_PLATFORM_IDS,
} from "../lib/social/config.ts";
import { cleanProviderMessage, ProviderError } from "../lib/social/errors.ts";
import {
  X_PRICING,
  formatUsd,
  hasLink,
  xCostEstimate,
} from "../lib/social/pricing.ts";
import { publishChain } from "../lib/social/chain.ts";
import {
  makeResumeToken,
  readResumeToken,
  RESUME_TTL_MS,
  validatePublishParts,
} from "../lib/social/publish.ts";
import {
  clearSessionCookie,
  makeSessionCookie,
  readStoredSession,
} from "../lib/social/session.ts";
import {
  parseCookies,
  requestOrigin,
  sameOrigin,
  serializeCookie,
} from "../lib/social/http.ts";
import * as x from "../lib/social/x.ts";
import * as linkedin from "../lib/social/linkedin.ts";
import * as threads from "../lib/social/threads.ts";
import { adapters } from "../lib/social/index.ts";
import { MAX_PARTS } from "../lib/formats.ts";
import { required } from "../lib/ping.ts";

const TAGS = required.join(" ");
const KEY_HEX = randomBytes(32).toString("hex");
const KEY_B64 = randomBytes(32).toString("base64");
const KEY_B64URL = randomBytes(32).toString("base64url");
const ENV_KEYS = [
  "SOCIAL_TOKEN_KEY",
  "X_CLIENT_ID",
  "X_CLIENT_SECRET",
  "X_REDIRECT_URI",
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
  "LINKEDIN_REDIRECT_URI",
  "LINKEDIN_VERSION",
  "THREADS_APP_ID",
  "THREADS_APP_SECRET",
  "THREADS_REDIRECT_URI",
  "THREADS_MANAGE_REPLIES",
];

function setEnv(values) {
  for (const key of ENV_KEYS) delete process.env[key];
  for (const [key, value] of Object.entries(values)) process.env[key] = value;
}

function fullEnv() {
  setEnv({
    SOCIAL_TOKEN_KEY: KEY_HEX,
    X_CLIENT_ID: "x-client",
    LINKEDIN_CLIENT_ID: "li-client",
    LINKEDIN_CLIENT_SECRET: "li-secret",
    THREADS_APP_ID: "th-app",
    THREADS_APP_SECRET: "th-secret",
  });
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function form(init) {
  assert.ok(init.body instanceof FormData, "expected FormData body");
  return Object.fromEntries(init.body.entries());
}

function storedSession(overrides = {}) {
  return {
    v: 1,
    accessToken: "access-1",
    refreshToken: "refresh-1",
    expiresAt: Date.now() + 3600_000,
    account: {
      id: "acct-1",
      name: "Asha Rao",
      handle: "asharao",
      avatar: "https://example.com/avatar.png",
    },
    connectedAt: Date.now(),
    ...overrides,
  };
}

function account(overrides = {}) {
  return {
    id: "acct-1",
    name: "Asha Rao",
    handle: "asharao",
    profileUrl: "https://example.com/asha",
    ...overrides,
  };
}

test("vault encrypts, authenticates and rejects tampering or the wrong purpose", () => {
  const key = Buffer.from(KEY_HEX, "hex");
  const sealed = encryptJson({ token: "secret-value" }, "aad:one", key);
  assert.equal(sealed.includes("secret-value"), false);
  assert.deepEqual(decryptJson(sealed, "aad:one", key), {
    token: "secret-value",
  });
  assert.equal(decryptJson(sealed, "aad:two", key), null);
  assert.equal(
    decryptJson(sealed, "aad:one", Buffer.from(KEY_B64, "base64")),
    null,
  );

  // Flip one character in the ciphertext/tag region.
  const middle = Math.floor(sealed.length / 2);
  const flipped =
    sealed.slice(0, middle) +
    (sealed[middle] === "A" ? "B" : "A") +
    sealed.slice(middle + 1);
  assert.equal(decryptJson(flipped, "aad:one", key), null);
  assert.equal(decryptJson("", "aad:one", key), null);
  assert.equal(decryptJson("not-base64-json", "aad:one", key), null);
  assert.equal(decryptJson(null, "aad:one", key), null);

  // Two encryptions of the same value use different IVs.
  assert.notEqual(
    encryptJson({ token: "same" }, "aad:one", key),
    encryptJson({ token: "same" }, "aad:one", key),
  );

  // Purpose-specific AADs prevent token swapping between cookie kinds.
  const asSession = encryptJson({ n: 1 }, socialAad("x"), key);
  assert.equal(decryptJson(asSession, oauthAad("x"), key), null);
  assert.equal(decryptJson(asSession, resumeAad("x"), key), null);
  assert.equal(decryptJson(asSession, socialAad("linkedin"), key), null);
  assert.deepEqual(decryptJson(asSession, socialAad("x"), key), { n: 1 });
  assert.notEqual(socialAad("x"), oauthAad("x"));

  assert.throws(
    () => encryptJson({ a: 1 }, "aad", null),
    /SOCIAL_TOKEN_KEY_MISSING/,
  );
});

test("tokenKey accepts 64 hex or 32-byte base64/base64url and nothing else", () => {
  setEnv({});
  assert.equal(tokenKey(), null);
  for (const value of [KEY_HEX, KEY_HEX.toUpperCase(), KEY_B64, KEY_B64URL]) {
    setEnv({ SOCIAL_TOKEN_KEY: value });
    assert.equal(tokenKey()?.length, 32, value);
  }
  for (const value of [
    "short",
    "z".repeat(64),
    KEY_HEX + "00",
    randomBytes(16).toString("hex"),
  ]) {
    setEnv({ SOCIAL_TOKEN_KEY: value });
    assert.equal(tokenKey(), null, value);
  }
});

test("cookie size checks cover the 4 KB browser budget", () => {
  assert.equal(MAX_COOKIE_BYTES, 4096);
  assert.equal(cookieSize("ping_x", "abc"), 10);
  assert.equal(assertCookieSize("ping_x", "abc"), "abc");
  assert.throws(
    () => assertCookieSize("ping_x", "a".repeat(MAX_COOKIE_BYTES)),
    /COOKIE_TOO_LARGE/,
  );
  // Multi-byte values are measured in bytes, not characters.
  assert.equal(cookieSize("ping_x", "😀"), "ping_x=".length + 4);
});

test("config requires the vault key and each platform's credentials", () => {
  setEnv({});
  assert.deepEqual(SOCIAL_PLATFORM_IDS, ["x", "linkedin", "threads"]);
  assert.equal(isSocialPlatform("x"), true);
  assert.equal(isSocialPlatform("linkedin"), true);
  assert.equal(isSocialPlatform("threads"), true);
  assert.equal(isSocialPlatform("facebook"), false);
  assert.equal(isSocialPlatform(null), false);
  for (const platform of SOCIAL_PLATFORM_IDS)
    assert.equal(getConfig(platform), null);

  setEnv({
    X_CLIENT_ID: "x-client",
    LINKEDIN_CLIENT_ID: "li-client",
    LINKEDIN_CLIENT_SECRET: "li-secret",
    THREADS_APP_ID: "th-app",
    THREADS_APP_SECRET: "th-secret",
  });
  // Without SOCIAL_TOKEN_KEY every Connect button stays hidden.
  for (const platform of SOCIAL_PLATFORM_IDS)
    assert.equal(getConfig(platform), null);

  fullEnv();
  assert.deepEqual(getConfig("x"), {
    clientId: "x-client",
    clientSecret: undefined,
    redirectUri: undefined,
  });
  assert.deepEqual(getConfig("linkedin"), {
    clientId: "li-client",
    clientSecret: "li-secret",
    redirectUri: undefined,
    version: "202611",
  });
  assert.deepEqual(getConfig("threads"), {
    clientId: "th-app",
    clientSecret: "th-secret",
    redirectUri: undefined,
    manageReplies: false,
  });

  setEnv({ SOCIAL_TOKEN_KEY: KEY_HEX, X_CLIENT_ID: "x-client" });
  assert.equal(getConfig("linkedin"), null);
  assert.equal(getConfig("threads"), null);

  setEnv({
    SOCIAL_TOKEN_KEY: KEY_HEX,
    X_CLIENT_ID: "x-client",
    LINKEDIN_CLIENT_ID: "li-client",
    LINKEDIN_CLIENT_SECRET: "li-secret",
    LINKEDIN_VERSION: "202501",
    LINKEDIN_REDIRECT_URI: "https://example.com/cb/li",
    THREADS_APP_ID: "th-app",
    THREADS_APP_SECRET: "th-secret",
    THREADS_MANAGE_REPLIES: "true",
  });
  assert.equal(getConfig("linkedin").version, "202501");
  assert.equal(getConfig("linkedin").redirectUri, "https://example.com/cb/li");
  assert.equal(getConfig("threads").manageReplies, true);

  const cfg = getConfig("x");
  assert.equal(
    resolveRedirectUri("x", cfg, "https://studio.example"),
    "https://studio.example/api/auth/x/callback",
  );
  setEnv({
    SOCIAL_TOKEN_KEY: KEY_HEX,
    X_CLIENT_ID: "x-client",
    X_REDIRECT_URI: "https://fixed.example/cb",
  });
  assert.equal(
    resolveRedirectUri("x", getConfig("x"), "https://studio.example"),
    "https://fixed.example/cb",
  );
});

test("provider error messages are clipped and never echo credentials", () => {
  assert.equal(
    cleanProviderMessage("  hello \n world  ", "fallback"),
    "hello world",
  );
  assert.equal(cleanProviderMessage("", "fallback"), "fallback");
  assert.equal(cleanProviderMessage(undefined, "fallback"), "fallback");
  assert.equal(
    cleanProviderMessage("Bearer abcdefghijklmnop", "fallback"),
    "fallback",
  );
  assert.equal(
    cleanProviderMessage("ghp_abcdefghijklmnop", "fallback"),
    "fallback",
  );
  assert.equal(
    cleanProviderMessage("sk-abcdefghijklmnop", "fallback"),
    "fallback",
  );
  assert.equal(cleanProviderMessage("x".repeat(400), "fallback").length, 240);
  const error = new ProviderError("nope", {
    reconnect: true,
    ambiguous: true,
    status: 500,
  });
  assert.equal(error.message, "nope");
  assert.equal(error.reconnect, true);
  assert.equal(error.ambiguous, true);
  assert.equal(error.status, 500);
  assert.ok(error instanceof Error);
});

test("X cost estimates use the published pay-per-use rates and flag link posts", () => {
  assert.equal(X_PRICING.post, 0.015);
  assert.equal(X_PRICING.postWithLink, 0.2);
  assert.equal(hasLink("plain text"), false);
  assert.equal(hasLink("see https://example.com/x"), true);
  assert.equal(hasLink("HTTP://EXAMPLE.COM"), true);

  const plain = xCostEstimate(["hello", "world"]);
  assert.deepEqual(plain, {
    posts: 2,
    withLink: 0,
    perPost: [0.015, 0.015],
    total: 0.03,
  });
  const linked = xCostEstimate(["see https://example.com/a", "plain"]);
  assert.deepEqual(linked, {
    posts: 2,
    withLink: 1,
    perPost: [0.2, 0.015],
    total: 0.215,
  });
  assert.equal(formatUsd(0.215), "$0.215");
  assert.equal(formatUsd(0), "$0.000");
  const many = xCostEstimate(
    Array.from({ length: 10 }, () => "https://example.com"),
  );
  assert.equal(many.total, 2);
  assert.equal(Number.isInteger(many.total * 1000), true);
});

test("OAuth authorization URLs request exactly the documented scopes", () => {
  const redirectUri = "https://studio.example/api/auth/x/callback";
  const xUrl = new URL(
    x.authUrl(
      { clientId: "x client" },
      { state: "s 1", codeChallenge: "chal", redirectUri },
    ),
  );
  assert.equal(xUrl.origin + xUrl.pathname, "https://x.com/i/oauth2/authorize");
  assert.equal(xUrl.searchParams.get("response_type"), "code");
  assert.equal(xUrl.searchParams.get("client_id"), "x client");
  assert.equal(xUrl.searchParams.get("redirect_uri"), redirectUri);
  assert.equal(
    xUrl.searchParams.get("scope"),
    "tweet.read tweet.write users.read offline.access",
  );
  assert.equal(xUrl.searchParams.get("state"), "s 1");
  assert.equal(xUrl.searchParams.get("code_challenge"), "chal");
  assert.equal(xUrl.searchParams.get("code_challenge_method"), "S256");
  assert.match(
    xUrl.search,
    /scope=tweet\.read%20tweet\.write%20users\.read%20offline\.access/,
  );
  assert.throws(
    () => x.authUrl({ clientId: "id" }, { state: "s", redirectUri }),
    /PKCE/,
  );

  const liUrl = new URL(
    linkedin.authUrl(
      { clientId: "li", clientSecret: "sec" },
      {
        state: "st",
        redirectUri: "https://studio.example/api/auth/linkedin/callback",
      },
    ),
  );
  assert.equal(
    liUrl.origin + liUrl.pathname,
    "https://www.linkedin.com/oauth/v2/authorization",
  );
  assert.equal(liUrl.searchParams.get("response_type"), "code");
  assert.equal(
    liUrl.searchParams.get("scope"),
    "openid profile w_member_social",
  );
  assert.equal(liUrl.searchParams.get("state"), "st");
  assert.equal(liUrl.searchParams.get("client_id"), "li");

  const thUrl = new URL(
    threads.authUrl(
      { clientId: "th", clientSecret: "sec" },
      {
        state: "st",
        redirectUri: "https://studio.example/api/auth/threads/callback",
      },
    ),
  );
  assert.equal(
    thUrl.origin + thUrl.pathname,
    "https://threads.com/oauth/authorize",
  );
  assert.equal(thUrl.searchParams.get("response_type"), "code");
  assert.equal(
    thUrl.searchParams.get("scope"),
    "threads_basic,threads_content_publish",
  );
  assert.equal(thUrl.searchParams.get("state"), "st");
  assert.equal(thUrl.searchParams.get("client_id"), "th");

  const replyUrl = new URL(
    threads.authUrl(
      { clientId: "th", clientSecret: "sec", manageReplies: true },
      {
        state: "st",
        redirectUri: "https://studio.example/api/auth/threads/callback",
      },
    ),
  );
  assert.equal(
    replyUrl.searchParams.get("scope"),
    "threads_basic,threads_content_publish,threads_manage_replies",
  );
  assert.deepEqual(
    [...x.scopes],
    ["tweet.read", "tweet.write", "users.read", "offline.access"],
  );
  assert.deepEqual(
    [...linkedin.scopes],
    ["openid", "profile", "w_member_social"],
  );
  assert.deepEqual(
    [...threads.scopes],
    ["threads_basic", "threads_content_publish"],
  );
  assert.equal(adapters.x, x.xAdapter);
  assert.equal(adapters.linkedin, linkedin.linkedinAdapter);
  assert.equal(adapters.threads, threads.threadsAdapter);
});

test("X token exchange supports public PKCE clients and confidential clients", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    return jsonResponse({
      access_token: "x-access",
      refresh_token: "x-refresh",
      expires_in: 7200,
      scope: "tweet.read tweet.write users.read offline.access",
    });
  });
  const started = Date.now();
  const pub = await x.exchange(
    { clientId: "public-id" },
    {
      code: "code-1",
      verifier: "verifier-1",
      redirectUri: "https://app.example/cb",
    },
  );
  assert.equal(calls[0].url, "https://api.x.com/2/oauth2/token");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(
    calls[0].init.headers["Content-Type"],
    "application/x-www-form-urlencoded",
  );
  assert.equal(calls[0].init.headers.Authorization, undefined);
  const body = calls[0].init.body;
  assert.equal(body.get("grant_type"), "authorization_code");
  assert.equal(body.get("code"), "code-1");
  assert.equal(body.get("code_verifier"), "verifier-1");
  assert.equal(body.get("client_id"), "public-id");
  assert.equal(body.get("redirect_uri"), "https://app.example/cb");
  assert.equal(pub.accessToken, "x-access");
  assert.equal(pub.refreshToken, "x-refresh");
  assert.ok(pub.expiresAt >= started + 7200_000);
  assert.equal(pub.scope, "tweet.read tweet.write users.read offline.access");

  await x.exchange(
    { clientId: "conf-id", clientSecret: "conf-secret" },
    {
      code: "code-2",
      verifier: "verifier-2",
      redirectUri: "https://app.example/cb",
    },
  );
  const basic = calls[1].init.headers.Authorization;
  assert.equal(
    basic,
    "Basic " + Buffer.from("conf-id:conf-secret").toString("base64"),
  );
  assert.equal(calls[1].init.body.get("client_id"), null);

  await assert.rejects(
    x.exchange(
      { clientId: "id" },
      { code: "c", redirectUri: "https://app.example/cb" },
    ),
    /PKCE/,
  );
  assert.equal(calls.length, 2);
});

test("X refresh keeps the old refresh token and asks to reconnect on expiry", async (t) => {
  await assert.rejects(
    x.refresh({ clientId: "id" }, storedSession({ refreshToken: undefined })),
    (error) => error instanceof ProviderError && error.reconnect === true,
  );
  let mode = "ok";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    if (mode === "ok")
      return jsonResponse({ access_token: "new-access", expires_in: 7200 });
    if (mode === "bad")
      return jsonResponse(
        { error: "invalid_request", error_description: "bad token" },
        400,
      );
    if (mode === "down") return jsonResponse({ error: "server_error" }, 503);
    if (mode === "connect-bad")
      return jsonResponse(
        { error: "invalid_request", error_description: "bad code" },
        400,
      );
    throw new TypeError("network down");
  });
  const refreshed = await x.refresh({ clientId: "id" }, storedSession());
  assert.equal(calls[0].init.body.get("grant_type"), "refresh_token");
  assert.equal(calls[0].init.body.get("refresh_token"), "refresh-1");
  assert.equal(refreshed.accessToken, "new-access");
  assert.equal(refreshed.refreshToken, "refresh-1");

  mode = "bad";
  await assert.rejects(
    x.refresh({ clientId: "id" }, storedSession()),
    (error) => error.reconnect === true && error.status === 400,
  );
  mode = "down";
  await assert.rejects(
    x.refresh({ clientId: "id" }, storedSession()),
    (error) =>
      error.reconnect === false && /Could not refresh x\.com/.test(error.message),
  );
  mode = "throw";
  await assert.rejects(
    x.refresh({ clientId: "id" }, storedSession()),
    (error) =>
      error.reconnect === false &&
      /did not respond while refreshing/.test(error.message),
  );
  mode = "connect-bad";
  await assert.rejects(
    x.exchange(
      { clientId: "id" },
      { code: "c", verifier: "v", redirectUri: "https://app.example/cb" },
    ),
    (error) =>
      error.reconnect === false &&
      error.message === "x.com connection failed: bad code",
  );
  mode = "throw";
  await assert.rejects(
    x.exchange(
      { clientId: "id" },
      { code: "c", verifier: "v", redirectUri: "https://app.example/cb" },
    ),
    (error) => /did not respond while connecting/.test(error.message),
  );
});

test("X profile maps the authenticated user and never leaks token errors", async (t) => {
  let captured;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    captured = { url, init };
    return jsonResponse({
      data: {
        id: "12345",
        name: "Asha Rao",
        username: "@asharao",
        profile_image_url: "https://pbs.twimg.com/asha.jpg",
      },
    });
  });
  const result = await x.profile(
    { clientId: "id" },
    { accessToken: "x-access" },
  );
  assert.equal(
    captured.url,
    "https://api.x.com/2/users/me?user.fields=id,name,username,profile_image_url",
  );
  assert.equal(captured.init.headers.Authorization, "Bearer x-access");
  assert.deepEqual(result, {
    id: "12345",
    name: "Asha Rao",
    handle: "asharao",
    avatar: "https://pbs.twimg.com/asha.jpg",
    profileUrl: "https://x.com/asharao",
  });

  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse({ title: "Unauthorized", detail: "Unauthorized" }, 401),
  );
  await assert.rejects(
    x.profile({ clientId: "id" }, { accessToken: "bad" }),
    /Could not read your x\.com profile/,
  );
});

test("X publishing posts a single tweet and chains replies with weighted limits upstream", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return jsonResponse({ data: { id: "post-" + calls.length } });
  });
  const input = {
    parts: ["one", "two", "three"],
    posted: [],
    account: account(),
  };
  const outcome = await x.publish(
    { clientId: "id" },
    { accessToken: "tok" },
    input,
  );
  assert.equal(outcome.ok, true);
  assert.equal(outcome.unclearAt, undefined);
  assert.deepEqual(outcome.posted, [
    { index: 0, id: "post-1", url: "https://x.com/asharao/status/post-1" },
    { index: 1, id: "post-2", url: "https://x.com/asharao/status/post-2" },
    { index: 2, id: "post-3", url: "https://x.com/asharao/status/post-3" },
  ]);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, "https://api.x.com/2/tweets");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer tok");
  assert.equal(calls[0].init.headers["Content-Type"], "application/json");
  assert.deepEqual(calls[0].body, { text: "one" });
  assert.deepEqual(calls[1].body, {
    text: "two",
    reply: { in_reply_to_tweet_id: "post-1" },
  });
  assert.deepEqual(calls[2].body, {
    text: "three",
    reply: { in_reply_to_tweet_id: "post-2" },
  });

  // Resuming skips already-posted parts and chains from the last posted id.
  calls.length = 0;
  const resumed = await x.publish(
    { clientId: "id" },
    { accessToken: "tok" },
    {
      parts: ["one", "two", "three"],
      posted: [
        { index: 0, id: "existing", url: "https://x.com/a/status/existing" },
      ],
      account: account(),
    },
  );
  assert.equal(resumed.ok, true);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].body, {
    text: "two",
    reply: { in_reply_to_tweet_id: "existing" },
  });
  assert.equal(resumed.posted.length, 3);
});

test("X publish failures distinguish clear rejection, ambiguity and expired auth", async (t) => {
  let replies = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  const input = { parts: ["one", "two"], posted: [], account: account() };
  const tokens = { accessToken: "tok" };

  // Clear 400 on part two: part one stays posted, no unclear marker, resumable.
  replies = [
    jsonResponse({ data: { id: "ok-1" } }),
    jsonResponse({ errors: [{ message: "Duplicate content" }] }, 400),
  ];
  const rejected = await x.publish({ clientId: "id" }, tokens, input);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.unclearAt, undefined);
  assert.equal(rejected.reconnect, false);
  assert.equal(rejected.posted.length, 1);
  assert.match(
    rejected.error,
    /x\.com rejected this post \(400\): Duplicate content/,
  );

  // 5xx on part one: outcome unclear, never resumable automatically.
  replies = [jsonResponse({ title: "Server Error" }, 500)];
  const unclear = await x.publish({ clientId: "id" }, tokens, input);
  assert.equal(unclear.unclearAt, 0);
  assert.equal(unclear.posted.length, 0);
  assert.match(unclear.error, /did not confirm whether this post was created/);

  // Network failure is ambiguous.
  replies = [new TypeError("socket hang up")];
  const network = await x.publish({ clientId: "id" }, tokens, input);
  assert.equal(network.unclearAt, 0);
  assert.equal(network.posted.length, 0);

  // 200 without an id means the post may exist, so it is ambiguous.
  replies = [jsonResponse({ data: {} })];
  const missingId = await x.publish({ clientId: "id" }, tokens, input);
  assert.equal(missingId.unclearAt, 0);
  assert.match(missingId.error, /did not return a post ID/);

  // 401 asks for reconnect so the route clears the cookie.
  replies = [jsonResponse({ title: "Unauthorized" }, 401)];
  const expired = await x.publish({ clientId: "id" }, tokens, input);
  assert.equal(expired.reconnect, true);
  assert.equal(expired.unclearAt, undefined);
  assert.match(expired.error, /Reconnect x\.com/);

  // 429 is a clear rejection with a wait hint.
  replies = [jsonResponse({ detail: "Too Many Requests" }, 429)];
  const limited = await x.publish({ clientId: "id" }, tokens, input);
  assert.equal(limited.unclearAt, undefined);
  assert.equal(limited.reconnect, false);
  assert.match(limited.error, /rate limit reached/);
  assert.equal(limited.error.includes("Too Many Requests"), true);
});

test("LinkedIn escapes little-text reserved characters and leaves prose intact", () => {
  assert.equal(linkedin.escapeLittle("plain text 123"), "plain text 123");
  assert.equal(
    linkedin.escapeLittle("a\\b|c{d}e@f[g]h(i)j<k>l#m*n_o~p"),
    "a\\\\b\\|c\\{d\\}e\\@f\\[g\\]h\\(i\\)j\\<k\\>l\\#m\\*n\\_o\\~p",
  );
  assert.equal(
    linkedin.escapeLittle("Commit (done) #SarvamYearEndHackathon @SarvamAI"),
    "Commit \\(done\\) \\#SarvamYearEndHackathon \\@SarvamAI",
  );
});

test("LinkedIn OAuth exchanges, refreshes and reads the member profile", async (t) => {
  const calls = [];
  let mode = "ok";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    if (url === "https://www.linkedin.com/oauth/v2/accessToken") {
      if (mode === "bad") return jsonResponse({ error: "invalid_grant" }, 400);
      return jsonResponse({
        access_token: "li-access",
        expires_in: 5184000,
        refresh_token: "li-refresh",
        scope: "openid profile w_member_social",
      });
    }
    assert.equal(url, "https://api.linkedin.com/v2/userinfo");
    return jsonResponse({
      sub: "abc_123",
      name: "Asha Rao",
      given_name: "Asha",
      family_name: "Rao",
      picture: "https://media.example/asha.jpg",
    });
  });
  const tokens = await linkedin.exchange(
    { clientId: "li-id", clientSecret: "li-secret" },
    {
      code: "li-code",
      redirectUri: "https://app.example/api/auth/linkedin/callback",
    },
  );
  assert.equal(calls[0].url, "https://www.linkedin.com/oauth/v2/accessToken");
  assert.equal(
    calls[0].init.headers["Content-Type"],
    "application/x-www-form-urlencoded",
  );
  assert.equal(calls[0].init.body.get("grant_type"), "authorization_code");
  assert.equal(calls[0].init.body.get("code"), "li-code");
  assert.equal(
    calls[0].init.body.get("redirect_uri"),
    "https://app.example/api/auth/linkedin/callback",
  );
  assert.equal(calls[0].init.body.get("client_id"), "li-id");
  assert.equal(calls[0].init.body.get("client_secret"), "li-secret");
  assert.equal(tokens.accessToken, "li-access");
  assert.equal(tokens.refreshToken, "li-refresh");
  assert.ok(tokens.expiresAt > Date.now() + 3600_000 * 24);

  const member = await linkedin.profile(
    { clientId: "li-id", clientSecret: "li-secret" },
    tokens,
  );
  assert.equal(calls[1].init.headers.Authorization, "Bearer li-access");
  assert.deepEqual(member, {
    id: "abc_123",
    name: "Asha Rao",
    handle: "",
    avatar: "https://media.example/asha.jpg",
    headline: "LinkedIn member",
  });

  const refreshed = await linkedin.refresh(
    { clientId: "li-id", clientSecret: "li-secret" },
    storedSession({ refreshToken: "li-refresh" }),
  );
  assert.equal(refreshed.accessToken, "li-access");
  assert.equal(calls[2].init.body.get("grant_type"), "refresh_token");

  mode = "bad";
  await assert.rejects(
    linkedin.refresh(
      { clientId: "li-id", clientSecret: "li-secret" },
      storedSession({ refreshToken: "li-refresh" }),
    ),
    (error) =>
      error.reconnect === true && /Reconnect LinkedIn/.test(error.message),
  );
  await assert.rejects(
    linkedin.refresh(
      { clientId: "li-id", clientSecret: "li-secret" },
      storedSession({ refreshToken: undefined }),
    ),
    (error) => error.reconnect === true,
  );
});

test("LinkedIn publishes a personal-profile post with the required headers and body", async (t) => {
  const calls = [];
  let next = () =>
    new Response(null, {
      status: 201,
      headers: { "x-restli-id": "urn:li:share:987" },
    });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return next();
  });
  const cfg = {
    clientId: "li-id",
    clientSecret: "li-secret",
    version: "202501",
  };
  const text =
    "Shipped (today) #SarvamYearEndHackathon https://example.com/a?x=1&y=2";
  const outcome = await linkedin.publish(
    cfg,
    { accessToken: "li-access" },
    {
      parts: [text],
      posted: [],
      account: account({ id: "abc_123", handle: "", headline: "Builder" }),
    },
  );
  assert.equal(outcome.ok, true);
  assert.deepEqual(outcome.posted, [
    {
      index: 0,
      id: "urn:li:share:987",
      url: "https://www.linkedin.com/feed/update/urn:li:share:987/",
    },
  ]);
  assert.equal(calls[0].url, "https://api.linkedin.com/rest/posts");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer li-access");
  assert.equal(calls[0].init.headers["X-Restli-Protocol-Version"], "2.0.0");
  assert.equal(calls[0].init.headers["LinkedIn-Version"], "202501");
  assert.deepEqual(calls[0].body, {
    author: "urn:li:person:abc_123",
    commentary: linkedin.escapeLittle(text),
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  });
  assert.equal(calls[0].body.commentary.includes("(today)"), false);

  // Default LinkedIn-Version is used when config omits one.
  await linkedin.publish(
    { clientId: "li-id", clientSecret: "li-secret" },
    { accessToken: "t" },
    {
      parts: ["hello"],
      posted: [],
      account: account({ id: "abc_123" }),
    },
  );
  assert.equal(calls[1].init.headers["LinkedIn-Version"], "202611");

  const input = {
    parts: ["one"],
    posted: [],
    account: account({ id: "abc_123" }),
  };
  next = () => jsonResponse({ message: "Server exploded" }, 500);
  const unclear = await linkedin.publish(cfg, { accessToken: "t" }, input);
  assert.equal(unclear.unclearAt, 0);
  assert.match(unclear.error, /did not confirm whether this post was created/);

  next = () => jsonResponse({ message: "Empty post" }, 400);
  const rejected = await linkedin.publish(cfg, { accessToken: "t" }, input);
  assert.equal(rejected.unclearAt, undefined);
  assert.match(
    rejected.error,
    /LinkedIn rejected this post \(400\): Empty post/,
  );

  next = () => jsonResponse({ message: "Invalid token" }, 401);
  const expired = await linkedin.publish(cfg, { accessToken: "t" }, input);
  assert.equal(expired.reconnect, true);
  assert.match(expired.error, /Reconnect LinkedIn/);

  next = () => jsonResponse({ message: "No permission" }, 403);
  const refused = await linkedin.publish(cfg, { accessToken: "t" }, input);
  assert.match(refused.error, /w_member_social/);
  assert.equal(refused.reconnect, false);

  next = () => new Response(null, { status: 201 });
  const noId = await linkedin.publish(cfg, { accessToken: "t" }, input);
  assert.equal(noId.unclearAt, 0);
  assert.match(noId.error, /did not return a post ID/);

  next = () => jsonResponse({ message: "Too many" }, 429);
  const limited = await linkedin.publish(cfg, { accessToken: "t" }, input);
  assert.match(limited.error, /rate limit reached/);

  const badAuthor = await linkedin.publish(
    cfg,
    { accessToken: "t" },
    {
      parts: ["one"],
      posted: [],
      account: account({ id: "urn:li:organization:1" }),
    },
  );
  assert.equal(badAuthor.ok, false);
  assert.equal(badAuthor.posted.length, 0);
  assert.equal(badAuthor.unclearAt, undefined);
  assert.equal(badAuthor.reconnect, true);
  assert.match(badAuthor.error, /profile ID is missing/);
});

test("Threads strips the code suffix, exchanges for a long-lived token and reads the profile", async (t) => {
  const calls = [];
  let shortToken = "short-access";
  let longToken = "long-access";
  let refreshMode = "ok";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    if (url === "https://graph.threads.com/oauth/access_token") {
      if (!shortToken)
        return jsonResponse(
          { error_message: "Invalid authorization code" },
          400,
        );
      return jsonResponse({ access_token: shortToken, user_id: "777" });
    }
    if (url.startsWith("https://graph.threads.com/access_token?")) {
      if (!longToken)
        return jsonResponse({ error_message: "Exchange denied" }, 400);
      return jsonResponse({ access_token: longToken, expires_in: 5184000 });
    }
    if (url.startsWith("https://graph.threads.com/refresh_access_token?")) {
      if (refreshMode === "bad")
        return jsonResponse({ error: { message: "Session invalid" } }, 400);
      return jsonResponse({
        access_token: "refreshed-access",
        expires_in: 5184000,
      });
    }
    if (url.startsWith("https://graph.threads.com/v1.0/me?")) {
      return jsonResponse({
        id: "777",
        username: "@asha",
        name: "Asha Rao",
        threads_profile_picture_url: "https://cdn.example/asha.jpg",
      });
    }
    throw new Error("unexpected " + url);
  });

  const tokens = await threads.exchange(
    { clientId: "th-app", clientSecret: "th-secret" },
    {
      code: "th-code#_",
      redirectUri: "https://app.example/api/auth/threads/callback",
    },
  );
  assert.equal(calls[0].url, "https://graph.threads.com/oauth/access_token");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(form(calls[0].init), {
    client_id: "th-app",
    client_secret: "th-secret",
    grant_type: "authorization_code",
    redirect_uri: "https://app.example/api/auth/threads/callback",
    code: "th-code",
  });
  const exchangeUrl = new URL(calls[1].url);
  assert.equal(
    exchangeUrl.origin + exchangeUrl.pathname,
    "https://graph.threads.com/access_token",
  );
  assert.equal(exchangeUrl.searchParams.get("grant_type"), "th_exchange_token");
  assert.equal(exchangeUrl.searchParams.get("client_secret"), "th-secret");
  assert.equal(exchangeUrl.searchParams.get("access_token"), "short-access");
  assert.equal(tokens.accessToken, "long-access");
  assert.ok(tokens.expiresAt > Date.now() + 50 * 24 * 3600_000);

  const member = await threads.profile(
    { clientId: "th-app", clientSecret: "th-secret" },
    tokens,
  );
  const meUrl = new URL(calls[2].url);
  assert.equal(meUrl.pathname, "/v1.0/me");
  assert.equal(
    meUrl.searchParams.get("fields"),
    "id,username,name,threads_profile_picture_url",
  );
  assert.equal(meUrl.searchParams.get("access_token"), "long-access");
  assert.deepEqual(member, {
    id: "777",
    name: "Asha Rao",
    handle: "asha",
    avatar: "https://cdn.example/asha.jpg",
    profileUrl: "https://www.threads.com/@asha",
  });

  const refreshed = await threads.refresh(
    { clientId: "th-app", clientSecret: "th-secret" },
    storedSession(),
  );
  const refreshUrl = new URL(calls[3].url);
  assert.equal(refreshUrl.pathname, "/refresh_access_token");
  assert.equal(refreshUrl.searchParams.get("grant_type"), "th_refresh_token");
  assert.equal(refreshUrl.searchParams.get("access_token"), "access-1");
  assert.equal(refreshed.accessToken, "refreshed-access");
  assert.equal(refreshed.refreshToken, undefined);

  refreshMode = "bad";
  await assert.rejects(
    threads.refresh(
      { clientId: "th-app", clientSecret: "th-secret" },
      storedSession(),
    ),
    (error) =>
      error.reconnect === true && /Reconnect Threads/.test(error.message),
  );

  shortToken = "";
  await assert.rejects(
    threads.exchange(
      { clientId: "th-app", clientSecret: "th-secret" },
      { code: "c", redirectUri: "https://app.example/cb" },
    ),
    /Threads connection failed/,
  );
  shortToken = "short-access";
  longToken = "";
  await assert.rejects(
    threads.exchange(
      { clientId: "th-app", clientSecret: "th-secret" },
      { code: "c#_", redirectUri: "https://app.example/cb" },
    ),
    /long-lived token/,
  );
});

test("Threads publishes through containers, chains replies and resolves permalinks", async (t) => {
  const calls = [];
  let permalinkOk = true;
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    calls.push({ url, init, method: init.method || "GET" });
    const formBody =
      init.body instanceof FormData
        ? Object.fromEntries(init.body.entries())
        : null;
    if (
      url === "https://graph.threads.com/v1.0/777/threads" &&
      init.method === "POST"
    ) {
      return jsonResponse({
        id:
          "container-" + calls.filter((c) => c.url.endsWith("/threads")).length,
      });
    }
    if (url === "https://graph.threads.com/v1.0/777/threads_publish") {
      return jsonResponse({
        id:
          "post-" +
          calls.filter((c) => c.url.endsWith("/threads_publish")).length,
      });
    }
    if (url.includes("?fields=permalink")) {
      if (!permalinkOk)
        return jsonResponse({ error: { message: "nope" } }, 400);
      return jsonResponse({
        permalink:
          "https://www.threads.com/@asha/post/" +
          url.match(/v1\.0\/([^?]+)/)[1],
      });
    }
    throw new Error("unexpected " + JSON.stringify({ url, formBody }));
  });

  const cfg = {
    clientId: "th-app",
    clientSecret: "th-secret",
    manageReplies: true,
  };
  const result = await threads.publish(
    cfg,
    { accessToken: "long-access" },
    {
      parts: ["first part", "second part"],
      posted: [],
      account: account({
        id: "777",
        profileUrl: "https://www.threads.com/@asha",
      }),
    },
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.posted, [
    {
      index: 0,
      id: "post-1",
      url: "https://www.threads.com/@asha/post/post-1",
    },
    {
      index: 1,
      id: "post-2",
      url: "https://www.threads.com/@asha/post/post-2",
    },
  ]);

  const containers = calls.filter(
    (c) => c.url === "https://graph.threads.com/v1.0/777/threads",
  );
  assert.equal(containers.length, 2);
  assert.equal(containers[0].method, "POST");
  assert.deepEqual(Object.fromEntries(containers[0].init.body.entries()), {
    media_type: "TEXT",
    text: "first part",
    access_token: "long-access",
  });
  assert.deepEqual(Object.fromEntries(containers[1].init.body.entries()), {
    media_type: "TEXT",
    text: "second part",
    access_token: "long-access",
    reply_to_id: "post-1",
  });
  const publishes = calls.filter(
    (c) => c.url === "https://graph.threads.com/v1.0/777/threads_publish",
  );
  assert.deepEqual(
    publishes.map((c) => Object.fromEntries(c.init.body.entries())),
    [
      { creation_id: "container-1", access_token: "long-access" },
      { creation_id: "container-2", access_token: "long-access" },
    ],
  );
  assert.equal(calls[2].method, "GET");
  assert.equal(
    calls[2].url.startsWith(
      "https://graph.threads.com/v1.0/post-1?fields=permalink&",
    ),
    true,
  );
  assert.equal(calls[2].url.includes("access_token=long-access"), true);
  assert.equal(calls[5].url.includes("v1.0/post-2?"), true);

  // Failed permalink lookup falls back to the profile URL without failing the post.
  permalinkOk = false;
  const fallback = await threads.publish(
    cfg,
    { accessToken: "long-access" },
    {
      parts: ["third part"],
      posted: [],
      account: account({
        id: "777",
        profileUrl: "https://www.threads.com/@asha",
      }),
    },
  );
  assert.equal(fallback.ok, true);
  assert.deepEqual(fallback.posted, [
    { index: 0, id: "post-3", url: "https://www.threads.com/@asha" },
  ]);
});

test("Threads failures distinguish container errors, publish ambiguity and missing reply scope", async (t) => {
  let queue = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const next = queue.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  const cfg = { clientId: "th-app", clientSecret: "th-secret" };
  const base = {
    posted: [],
    account: account({
      id: "777",
      profileUrl: "https://www.threads.com/@asha",
    }),
  };

  // Container creation failure (403 on a reply) is clear: nothing published, resumable.
  queue = [
    jsonResponse({ id: "container-1" }),
    jsonResponse({ id: "post-1" }),
    jsonResponse({ permalink: "https://www.threads.com/@asha/post/post-1" }),
    jsonResponse({ error: { message: "Missing permission" } }, 403),
  ];
  const refused = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one", "two"] },
  );
  assert.equal(refused.ok, false);
  assert.equal(refused.unclearAt, undefined);
  assert.equal(refused.posted.length, 1);
  assert.match(
    refused.error,
    /threads_content_publish and threads_manage_replies/,
  );
  assert.match(refused.error, /Missing permission/);

  // publishContainer 401 asks to reconnect.
  queue = [
    jsonResponse({ id: "container-1" }),
    jsonResponse({ message: "Expired" }, 401),
  ];
  const expired = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one"] },
  );
  assert.equal(expired.reconnect, true);
  assert.equal(expired.unclearAt, undefined);

  // publishContainer 500 is ambiguous (the post may exist).
  queue = [
    jsonResponse({ id: "container-1" }),
    jsonResponse({ message: "Boom" }, 500),
  ];
  const unclear = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one"] },
  );
  assert.equal(unclear.unclearAt, 0);
  assert.equal(unclear.reconnect, false);

  // Network error during publishContainer is ambiguous.
  queue = [jsonResponse({ id: "container-1" }), new TypeError("reset")];
  const network = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one"] },
  );
  assert.equal(network.unclearAt, 0);

  // Network error while creating a container is safe: nothing was published.
  queue = [new TypeError("reset")];
  const safe = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one"] },
  );
  assert.equal(safe.unclearAt, undefined);
  assert.equal(safe.posted.length, 0);
  assert.match(safe.error, /Nothing was published/);

  // Missing id in a 200 publish response is ambiguous.
  queue = [jsonResponse({ id: "container-1" }), jsonResponse({})];
  const missingId = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one"] },
  );
  assert.equal(missingId.unclearAt, 0);

  // 429 from the container endpoint is a clear rate limit with no post created.
  queue = [jsonResponse({ error: { message: "Slow down" } }, 429)];
  const limited = await threads.publish(
    cfg,
    { accessToken: "t" },
    { ...base, parts: ["one"] },
  );
  assert.equal(limited.unclearAt, undefined);
  assert.match(limited.error, /rate limit reached/);
});

test("publishChain never retries posted parts and treats unknown exceptions as unclear", async () => {
  const sent = [];
  const partial = await publishChain(
    {
      parts: ["a", "b", "c"],
      posted: [{ index: 0, id: "p0", url: "https://example.com/0" }],
      account: account(),
    },
    async (text, index, parentId) => {
      sent.push({ text, index, parentId });
      if (index === 2)
        throw new ProviderError("Clear rejection", { status: 400 });
      return { id: "p" + index, url: "https://example.com/" + index };
    },
  );
  assert.deepEqual(sent, [
    { text: "b", index: 1, parentId: "p0" },
    { text: "c", index: 2, parentId: "p1" },
  ]);
  assert.equal(partial.ok, false);
  assert.equal(partial.unclearAt, undefined);
  assert.equal(partial.reconnect, false);
  assert.deepEqual(
    partial.posted.map((p) => p.id),
    ["p0", "p1"],
  );

  const unexpected = await publishChain(
    { parts: ["a", "b"], posted: [], account: account() },
    async (text, index) => {
      if (index === 1) throw new Error("kaboom");
      return { id: "p0", url: "https://example.com/0" };
    },
  );
  assert.equal(unexpected.unclearAt, 1);
  assert.equal(unexpected.posted.length, 1);
  assert.match(unexpected.error, /did not respond as expected/);

  const reconnect = await publishChain(
    { parts: ["a", "b"], posted: [], account: account() },
    async (text, index) => {
      if (index === 0)
        throw new ProviderError("Expired", { reconnect: true, status: 401 });
      return { id: "p" + index, url: "https://example.com/" + index };
    },
  );
  assert.equal(reconnect.reconnect, true);
  assert.equal(reconnect.unclearAt, undefined);
});

test("validatePublishParts re-checks text, lengths, secrets and event tags on the server", () => {
  const ok = (platform, parts) => {
    const result = validatePublishParts(platform, parts, true);
    assert.equal(result.ok, true, platform + ": " + (result.error || ""));
  };
  const bad = (platform, parts, pattern, requireTags = true, status = 400) => {
    const result = validatePublishParts(platform, parts, requireTags);
    assert.equal(result.ok, false, platform);
    assert.equal(result.status, status);
    assert.match(result.error, pattern);
  };

  ok("x", ["hello " + TAGS]);
  assert.equal(TAGS.length, 48);
  // 280 = 231 + 1 space + 48 tag characters.
  ok("x", ["a".repeat(280 - 1 - TAGS.length) + " " + TAGS]);
  bad(
    "x",
    ["a".repeat(281 - 1 - TAGS.length) + " " + TAGS],
    /weighted characters/,
  );
  // Each emoji weighs 2 on X: 115*2 + 1 + 48 = 279, 116*2 + 1 + 48 = 281.
  ok("x", ["😀".repeat(115) + " " + TAGS]);
  bad("x", ["😀".repeat(116) + " " + TAGS], /weighted characters/);
  ok("linkedin", ["word ".repeat(500) + TAGS]);
  bad("linkedin", ["word ".repeat(591) + TAGS], /LinkedIn allows 3000/);
  bad("linkedin", ["one " + TAGS, "two " + TAGS], /one post/);
  ok("threads", ["a".repeat(500 - 1 - TAGS.length) + " " + TAGS]);
  bad(
    "threads",
    ["a".repeat(501 - 1 - TAGS.length) + " " + TAGS],
    /Threads allows 500/,
  );
  // Threads counts emoji as 4 UTF-8 bytes: 112*4 + 1 + 48 = 497; 113*4 = 501.
  ok("threads", ["😀".repeat(112) + " " + TAGS]);
  bad("threads", ["😀".repeat(113) + " " + TAGS], /Threads allows 500/);

  bad("x", [], /Add text/);
  bad("x", "not an array", /Add text/);
  bad(
    "x",
    Array.from({ length: MAX_PARTS + 1 }, () => "hi"),
    /at most 25 parts/,
  );
  bad("x", [42], /must be text/);
  bad("x", ["hello " + TAGS, "   "], /Every part needs some text/);
  bad("x", ["x".repeat(6001)], /too long/);

  bad("x", ["ghp_abcdefghijklmnop " + TAGS], /credentials/);
  bad("linkedin", ["my password: hunter2 " + TAGS], /credentials/);
  bad("threads", ["token=abcdefgh " + TAGS], /credentials/);

  bad(
    "x",
    ["hello without tags"],
    /Include each event tag exactly once: @SarvamAI @SarvamForDevs #SarvamYearEndHackathon/,
  );
  bad(
    "x",
    ["@SarvamAI @SarvamForDevs @SarvamAI #SarvamYearEndHackathon"],
    /@SarvamAI/,
  );
  bad("x", ["hello " + TAGS, "again @SarvamAI"], /@SarvamAI/);
  const skipped = validatePublishParts("x", ["hello"], false);
  assert.equal(skipped.ok, true);
});

test("resume tokens are bound to platform, parts and time", () => {
  fullEnv();
  const parts = ["one " + TAGS, "two", "three"];
  const posted = [
    { index: 0, id: "post-1", url: "https://x.com/asha/status/post-1" },
  ];
  const token = makeResumeToken("x", parts, posted);
  assert.deepEqual(readResumeToken("x", parts, token), { ok: true, posted });

  assert.equal(readResumeToken("x", parts, "garbage").ok, false);
  assert.equal(readResumeToken("x", parts, "").ok, false);
  assert.equal(readResumeToken("x", parts, 123).ok, false);
  assert.equal(readResumeToken("x", parts, "a".repeat(4001)).ok, false);

  const tampered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
  const bad = readResumeToken("x", parts, tampered);
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 400);

  // Moving a token to another platform fails authentication.
  assert.equal(readResumeToken("linkedin", [parts[0]], token).ok, false);

  // Editing the text after a partial publish is rejected without retrying.
  const changed = readResumeToken(
    "x",
    [parts[0], "two edited", parts[2]],
    token,
  );
  assert.equal(changed.ok, false);
  assert.equal(changed.status, 409);
  assert.match(changed.error, /text changed/);

  // Expired payloads are rejected even when correctly encrypted.
  const key = Buffer.from(KEY_HEX, "hex");
  const expired = encryptJson(
    {
      v: 1,
      platform: "x",
      hash: "irrelevant",
      posted,
      exp: Date.now() - 1,
    },
    resumeAad("x"),
    key,
  );
  const expiry = readResumeToken("x", parts, expired);
  assert.equal(expiry.ok, false);
  assert.equal(expiry.status, 400);

  // Tokens with every part already posted have nothing left to resume.
  const all = makeResumeToken(
    "x",
    parts,
    parts.map((_, index) => ({
      index,
      id: "post-" + index,
      url: "https://x.com/asha/status/post-" + index,
    })),
  );
  const done = readResumeToken("x", parts, all);
  assert.equal(done.ok, false);
  assert.match(done.error, /already posted/);

  // Posted ids and URLs are schema-checked before use.
  for (const corrupt of [
    [{ index: 1, id: "post-1", url: "https://x.com/a/status/1" }],
    [{ index: 0, id: "bad id with spaces", url: "https://x.com/a/status/1" }],
    [{ index: 0, id: "post-1", url: "javascript:alert(1)" }],
    [],
  ]) {
    const forged = encryptJson(
      {
        v: 1,
        platform: "x",
        hash: "x",
        posted: corrupt,
        exp: Date.now() + 60000,
      },
      resumeAad("x"),
      key,
    );
    assert.equal(readResumeToken("x", parts, forged).ok, false);
  }
  assert.equal(RESUME_TTL_MS, 3600_000);
});

test("encrypted session cookies carry the right flags and reject oversized payloads", () => {
  fullEnv();
  const session = storedSession();
  const cookie = makeSessionCookie("x", session);
  assert.match(cookie, /^ping_x=/);
  assert.match(cookie, /; Path=\//);
  assert.match(cookie, /; Max-Age=5184000/);
  assert.match(cookie, /; HttpOnly/);
  assert.match(cookie, /; Secure/);
  assert.match(cookie, /; SameSite=Lax/);
  assert.equal(cookie.includes("access-1"), false);
  assert.equal(cookie.includes("Asha"), false);

  const request = new Request("https://studio.example/api/social/accounts", {
    headers: {
      cookie: "ping_x=" + cookie.split(";")[0].slice("ping_x=".length),
    },
  });
  assert.deepEqual(readStoredSession(request, "x"), session);
  // A cookie for one platform cannot be replayed as another.
  assert.equal(readStoredSession(request, "linkedin"), null);
  assert.equal(
    readStoredSession(new Request("https://studio.example/"), "x"),
    null,
  );
  assert.equal(
    readStoredSession(
      new Request("https://studio.example/", {
        headers: { cookie: "ping_x=broken" },
      }),
      "x",
    ),
    null,
  );
  assert.equal(
    readStoredSession(
      new Request("https://studio.example/", {
        headers: {
          cookie: "ping_x=" + encryptJson({ ...session, v: 2 }, socialAad("x")),
        },
      }),
      "x",
    ),
    null,
  );
  assert.equal(
    readStoredSession(
      new Request("https://studio.example/", {
        headers: {
          cookie:
            "ping_x=" +
            encryptJson({ ...session, account: { id: "1" } }, socialAad("x")),
        },
      }),
      "x",
    ),
    null,
  );

  const cleared = clearSessionCookie("x");
  assert.match(cleared, /^ping_x=;/);
  assert.match(cleared, /Max-Age=0/);
  assert.match(cleared, /Expires=Thu, 01 Jan 1970/);

  assert.throws(
    () =>
      makeSessionCookie("x", storedSession({ refreshToken: "r".repeat(5000) })),
    /COOKIE_TOO_LARGE/,
  );
});

test("cookie, origin and query helpers follow the request host", () => {
  const req = new Request("http://internal:3000/api/publish/x", {
    headers: {
      host: "internal:3000",
      "x-forwarded-host": "studio.example, proxy.local",
      "x-forwarded-proto": "https, http",
    },
  });
  assert.equal(requestOrigin(req), "https://studio.example");
  assert.equal(
    sameOrigin(
      new Request(req.url, {
        headers: { host: "internal:3000", origin: "http://internal:3000" },
      }),
    ),
    true,
  );
  assert.equal(
    sameOrigin(
      new Request(req.url, {
        headers: { host: "internal:3000", origin: "https://evil.example" },
      }),
    ),
    false,
  );
  assert.equal(
    sameOrigin(new Request(req.url, { headers: { host: "internal:3000" } })),
    false,
  );

  assert.deepEqual(
    parseCookies(
      new Request("http://x/", {
        headers: { cookie: "a=1; b=two=three; =bad; a=later" },
      }),
    ),
    {
      a: "1",
      b: "two=three",
    },
  );
  assert.match(
    serializeCookie("ping_oauth_x", "v", { maxAge: 600, path: "/api/auth/x" }),
    /^ping_oauth_x=v; Path=\/api\/auth\/x; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/,
  );
  assert.match(serializeCookie("a", "b", { maxAge: 0 }), /Max-Age=0/);
});
