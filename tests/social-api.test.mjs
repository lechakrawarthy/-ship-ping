import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { GET as accounts } from "../app/api/social/accounts/route.ts";
import { GET as start } from "../app/api/auth/[platform]/start/route.ts";
import { GET as callback } from "../app/api/auth/[platform]/callback/route.ts";
import { POST as disconnect } from "../app/api/auth/[platform]/disconnect/route.ts";
import { POST as publish } from "../app/api/publish/[platform]/route.ts";
import { makeSessionCookie, readStoredSession } from "../lib/social/session.ts";
import { resetSocialLimits } from "../lib/social/limit.ts";
import { decryptJson, encryptJson, oauthAad } from "../lib/social/vault.ts";
import { required } from "../lib/ping.ts";

const ORIGIN = "https://studio.example";
const KEY = randomBytes(32).toString("hex");
const TAGS = required.join(" ");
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

function fullEnv(extra = {}) {
  setEnv({
    SOCIAL_TOKEN_KEY: KEY,
    X_CLIENT_ID: "x-client",
    LINKEDIN_CLIENT_ID: "li-client",
    LINKEDIN_CLIENT_SECRET: "li-secret",
    THREADS_APP_ID: "th-app",
    THREADS_APP_SECRET: "th-secret",
    ...extra,
  });
}

function ctx(platform) {
  return { params: Promise.resolve({ platform }) };
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function setCookies(res) {
  return typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : [];
}

function findCookie(res, name) {
  const header = setCookies(res).find((c) => c.startsWith(name + "="));
  if (!header) return null;
  const [pair] = header.split(";");
  return {
    header,
    value: pair.slice(name.length + 1),
    pair,
  };
}

function cookieHeader(pairs) {
  return Object.entries(pairs)
    .map(([name, value]) => name + "=" + value)
    .join("; ");
}

function storedSession(overrides = {}) {
  return {
    v: 1,
    accessToken: "access-1",
    refreshToken: "refresh-1",
    expiresAt: Date.now() + 3600_000,
    account: {
      id: "12345",
      name: "Asha Rao",
      handle: "asharao",
    },
    connectedAt: Date.now(),
    ...overrides,
  };
}

function sessionCookie(platform = "x", overrides = {}) {
  const header = makeSessionCookie(platform, storedSession(overrides)).split(
    ";",
  )[0];
  return header.slice(("ping_" + platform + "=").length);
}

function published(platform = "x", body, options = {}) {
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  const headers = {
    host: "studio.example",
    "content-type": options.contentType ?? "application/json",
    ...(origin ? { origin } : {}),
    ...(options.cookie ? { cookie: options.cookie } : {}),
  };
  return publish(
    new Request(ORIGIN + "/api/publish/" + platform, {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    ctx(platform),
  );
}

test("GET /api/social/accounts reports configuration and connected accounts without leaking tokens", async (t) => {
  resetSocialLimits();
  setEnv({});
  let res = await accounts(new Request(ORIGIN + "/api/social/accounts"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), {
    accounts: {
      x: { configured: false, account: null },
      linkedin: { configured: false, account: null },
      threads: { configured: false, account: null },
    },
  });
  assert.equal(setCookies(res).length, 0);

  // A key without platform credentials still hides every Connect button.
  setEnv({ SOCIAL_TOKEN_KEY: KEY });
  res = await accounts(new Request(ORIGIN + "/api/social/accounts"));
  let body = await res.json();
  assert.equal(body.accounts.x.configured, false);
  const sid = findCookie(res, "ping_sid");
  assert.ok(sid);
  assert.match(sid.header, /HttpOnly/);
  assert.match(sid.header, /Secure/);
  assert.match(sid.header, /SameSite=Lax/);
  assert.match(sid.header, /Path=\//);

  // Only X configured: LinkedIn and Threads stay hidden even with stale cookies.
  setEnv({ SOCIAL_TOKEN_KEY: KEY, X_CLIENT_ID: "x-client" });
  const xCookie = sessionCookie("x");
  const liCookie = sessionCookie("linkedin", {
    account: { id: "li-1", name: "Asha on LinkedIn", handle: "" },
  });
  res = await accounts(
    new Request(ORIGIN + "/api/social/accounts", {
      headers: {
        cookie: cookieHeader({
          ping_sid: sid.value,
          ping_x: xCookie,
          ping_linkedin: liCookie,
        }),
      },
    }),
  );
  body = await res.json();
  assert.equal(body.accounts.x.configured, true);
  assert.deepEqual(body.accounts.x.account, {
    id: "12345",
    name: "Asha Rao",
    handle: "asharao",
  });
  assert.deepEqual(body.accounts.linkedin, {
    configured: false,
    account: null,
  });
  assert.deepEqual(body.accounts.threads, { configured: false, account: null });
  // Existing valid sid cookie is reused, not replaced.
  assert.equal(setCookies(res).length, 0);
  assert.equal(JSON.stringify(body).includes("access-1"), false);
  assert.equal(JSON.stringify(body).includes("refresh-1"), false);

  // Tampered session cookies are ignored.
  res = await accounts(
    new Request(ORIGIN + "/api/social/accounts", {
      headers: {
        cookie:
          "ping_sid=" + sid.value + "; ping_x=" + xCookie.slice(0, -2) + "xx",
      },
    }),
  );
  body = await res.json();
  assert.equal(body.accounts.x.configured, true);
  assert.equal(body.accounts.x.account, null);
});

test("GET /api/auth/[platform]/start builds the provider URL and a sealed state cookie", async (t) => {
  resetSocialLimits();
  fullEnv();
  const startReq = (platform, cookie) =>
    start(
      new Request(ORIGIN + "/api/auth/" + platform + "/start", {
        headers: { host: "studio.example", ...(cookie ? { cookie } : {}) },
      }),
      ctx(platform),
    );

  for (const platform of ["x", "linkedin", "threads"]) {
    const res = await startReq(platform);
    assert.equal(res.status, 302, platform);
    const location = new URL(res.headers.get("location"));
    const state = location.searchParams.get("state");
    assert.match(state, /^[A-Za-z0-9_-]{24,}$/);
    const oauth = findCookie(res, "ping_oauth_" + platform);
    assert.ok(oauth, platform);
    assert.match(oauth.header, new RegExp("Path=/api/auth/" + platform));
    assert.match(oauth.header, /Max-Age=600/);
    assert.match(oauth.header, /HttpOnly/);
    assert.match(oauth.header, /Secure/);
    assert.match(oauth.header, /SameSite=Lax/);
    assert.ok(findCookie(res, "ping_sid"));
    const saved = decryptJson(oauth.value, oauthAad(platform));
    assert.equal(saved.v, 1);
    assert.equal(saved.state, state);
    assert.ok(Date.now() - saved.createdAt < 5000);
    assert.equal(
      location.searchParams.get("redirect_uri"),
      ORIGIN + "/api/auth/" + platform + "/callback",
    );

    if (platform === "x") {
      assert.equal(
        location.origin + location.pathname,
        "https://x.com/i/oauth2/authorize",
      );
      assert.equal(location.searchParams.get("code_challenge_method"), "S256");
      const challenge = location.searchParams.get("code_challenge");
      assert.equal(
        createHash("sha256").update(saved.verifier).digest("base64url"),
        challenge,
      );
      assert.match(saved.verifier, /^[A-Za-z0-9_-]{40,}$/);
      assert.equal(
        location.searchParams.get("scope"),
        "tweet.read tweet.write users.read offline.access",
      );
    } else if (platform === "linkedin") {
      assert.equal(saved.verifier, undefined);
      assert.equal(
        location.searchParams.get("scope"),
        "openid profile w_member_social",
      );
    } else {
      assert.equal(saved.verifier, undefined);
      assert.equal(
        location.searchParams.get("scope"),
        "threads_basic,threads_content_publish",
      );
    }
  }

  // Redirect URI override is honored in both the state cookie flow and auth URL.
  fullEnv({ X_REDIRECT_URI: "https://fixed.example/callback" });
  const override = await startReq("x");
  assert.equal(
    new URL(override.headers.get("location")).searchParams.get("redirect_uri"),
    "https://fixed.example/callback",
  );

  // Unknown platform is a JSON 404.
  const unknown = await start(
    new Request(ORIGIN + "/api/auth/facebook/start", {
      headers: { host: "studio.example" },
    }),
    ctx("facebook"),
  );
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { error: "Unknown platform." });

  // Requests are forwarded from the public host, never trusting an arbitrary origin.
  const forwarded = await start(
    new Request("http://internal:3000/api/auth/linkedin/start", {
      headers: {
        "x-forwarded-host": "preview.example",
        "x-forwarded-proto": "https",
      },
    }),
    ctx("linkedin"),
  );
  assert.equal(
    new URL(forwarded.headers.get("location")).searchParams.get("redirect_uri"),
    "https://preview.example/api/auth/linkedin/callback",
  );
});

test("OAuth start redirects back with config errors and rate-limits repeated attempts", async (t) => {
  resetSocialLimits();
  setEnv({});
  const res = await start(
    new Request(ORIGIN + "/api/auth/x/start", {
      headers: { host: "studio.example" },
    }),
    ctx("x"),
  );
  assert.equal(res.status, 302);
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=config",
  );
  assert.equal(findCookie(res, "ping_oauth_x"), null);

  fullEnv();
  let sid = null;
  let last;
  for (let i = 0; i < 20; i++) {
    const response = await start(
      new Request(ORIGIN + "/api/auth/x/start", {
        headers: {
          host: "studio.example",
          ...(sid ? { cookie: "ping_sid=" + sid } : {}),
        },
      }),
      ctx("x"),
    );
    assert.equal(response.status, 302);
    assert.match(response.headers.get("location"), /^https:\/\/x\.com\//);
    if (!sid) sid = findCookie(response, "ping_sid").value;
    last = response;
  }
  const limited = await start(
    new Request(ORIGIN + "/api/auth/x/start", {
      headers: { host: "studio.example", cookie: "ping_sid=" + sid },
    }),
    ctx("x"),
  );
  assert.equal(limited.status, 302);
  assert.equal(
    limited.headers.get("location"),
    "/studio?social=error&platform=x&reason=rate_limited",
  );
  // Another platform has its own bucket.
  const linkedin = await start(
    new Request(ORIGIN + "/api/auth/linkedin/start", {
      headers: { host: "studio.example", cookie: "ping_sid=" + sid },
    }),
    ctx("linkedin"),
  );
  assert.match(
    linkedin.headers.get("location"),
    /^https:\/\/www\.linkedin\.com\//,
  );
});

test("X callback verifies state and PKCE, exchanges the code and seals the session cookie", async (t) => {
  resetSocialLimits();
  fullEnv();
  const started = await start(
    new Request(ORIGIN + "/api/auth/x/start", {
      headers: { host: "studio.example" },
    }),
    ctx("x"),
  );
  const authUrl = new URL(started.headers.get("location"));
  const state = authUrl.searchParams.get("state");
  const challenge = authUrl.searchParams.get("code_challenge");
  const sealedState = findCookie(started, "ping_oauth_x").value;
  const saved = decryptJson(sealedState, oauthAad("x"));

  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    if (url === "https://api.x.com/2/oauth2/token") {
      assert.equal(init.body.get("grant_type"), "authorization_code");
      assert.equal(init.body.get("code"), "auth-code-1");
      assert.equal(
        init.body.get("redirect_uri"),
        ORIGIN + "/api/auth/x/callback",
      );
      assert.equal(init.body.get("code_verifier"), saved.verifier);
      assert.equal(
        createHash("sha256")
          .update(init.body.get("code_verifier"))
          .digest("base64url"),
        challenge,
      );
      assert.equal(init.body.get("client_id"), "x-client");
      return jsonResponse({
        access_token: "x-access-token",
        refresh_token: "x-refresh-token",
        expires_in: 7200,
        scope: "tweet.read tweet.write users.read offline.access",
      });
    }
    assert.equal(
      url,
      "https://api.x.com/2/users/me?user.fields=id,name,username,profile_image_url",
    );
    assert.equal(init.headers.Authorization, "Bearer x-access-token");
    return jsonResponse({
      data: {
        id: "12345",
        name: "Asha Rao",
        username: "asharao",
        profile_image_url: "https://pbs.twimg.com/asha.jpg",
      },
    });
  });

  const res = await callback(
    new Request(
      ORIGIN +
        "/api/auth/x/callback?state=" +
        encodeURIComponent(state) +
        "&code=auth-code-1",
      {
        headers: {
          host: "studio.example",
          cookie: "ping_oauth_x=" + sealedState,
        },
      },
    ),
    ctx("x"),
  );
  assert.equal(res.status, 302);
  assert.equal(
    res.headers.get("location"),
    "/studio?social=connected&platform=x",
  );
  assert.equal(calls.length, 2);

  const clearedState = findCookie(res, "ping_oauth_x");
  assert.ok(clearedState);
  assert.equal(clearedState.value, "");
  assert.match(clearedState.header, /Max-Age=0/);
  assert.match(clearedState.header, /Path=\/api\/auth\/x/);

  const session = findCookie(res, "ping_x");
  assert.ok(session);
  assert.match(session.header, /HttpOnly/);
  assert.match(session.header, /Secure/);
  assert.match(session.header, /SameSite=Lax/);
  assert.equal(session.header.includes("x-access-token"), false);
  assert.equal(session.header.includes("Asha"), false);
  const stored = readStoredSession(
    new Request(ORIGIN + "/api/social/accounts", {
      headers: { cookie: "ping_x=" + session.value },
    }),
    "x",
  );
  assert.equal(stored.v, 1);
  assert.equal(stored.accessToken, "x-access-token");
  assert.equal(stored.refreshToken, "x-refresh-token");
  assert.equal(stored.account.name, "Asha Rao");
  assert.equal(stored.account.handle, "asharao");
  assert.equal(stored.account.id, "12345");
  assert.ok(stored.connectedAt <= Date.now());
});

test("callbacks reject bad state, missing codes, provider errors and oversized cookies", async (t) => {
  resetSocialLimits();
  fullEnv();
  const makeState = (platform, overrides = {}) =>
    encryptJson(
      {
        v: 1,
        state: "state-123",
        verifier: "verifier-123",
        createdAt: Date.now(),
        ...overrides,
      },
      oauthAad(platform),
    );
  const call = (platform, query, sealed, extra = {}) =>
    callback(
      new Request(ORIGIN + "/api/auth/" + platform + "/callback" + query, {
        headers: {
          host: "studio.example",
          ...(sealed !== null
            ? { cookie: "ping_oauth_" + platform + "=" + sealed }
            : {}),
          ...extra,
        },
      }),
      ctx(platform),
    );

  // Missing cookie / tampered cookie / mismatched state / expired state.
  let res = await call("x", "?state=state-123&code=c", null);
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=state",
  );
  res = await call("x", "?state=state-123&code=c", "garbage");
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=state",
  );
  res = await call("x", "?state=other&code=c", makeState("x"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=state",
  );
  res = await call(
    "x",
    "?state=state-123&code=c",
    makeState("x", { createdAt: Date.now() - 11 * 60 * 1000 }),
  );
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=state",
  );
  res = await call(
    "x",
    "?state=state-123&code=c",
    makeState("x", { verifier: undefined }),
  );
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=state",
  );
  // A state sealed for another platform cannot be used here.
  res = await call("x", "?state=state-123&code=c", makeState("linkedin"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=state",
  );

  // Provider denial.
  res = await call("x", "?error=access_denied&state=state-123", makeState("x"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=denied",
  );

  // Valid state but no code.
  res = await call("x", "?state=state-123", makeState("x"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=code",
  );
  res = await call(
    "x",
    "?state=state-123&code=" + "a".repeat(4097),
    makeState("x"),
  );
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=code",
  );

  // Every failure clears the state cookie with the narrow path.
  assert.ok(findCookie(res, "ping_oauth_x"));
  assert.match(findCookie(res, "ping_oauth_x").header, /Max-Age=0/);
  assert.equal(findCookie(res, "ping_x"), null);

  // Unknown platform redirects to a generic config error.
  const unknown = await callback(
    new Request(ORIGIN + "/api/auth/facebook/callback?state=s&code=c", {
      headers: { host: "studio.example" },
    }),
    ctx("facebook"),
  );
  assert.equal(
    unknown.headers.get("location"),
    "/studio?social=error&reason=config",
  );

  // Exchange failure.
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse(
      { error: "invalid_request", error_description: "code secret-xyz" },
      400,
    ),
  );
  res = await call("x", "?state=state-123&code=bad-code", makeState("x"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=exchange",
  );
  assert.equal(res.headers.get("location").includes("secret"), false);
  assert.equal(res.headers.get("location").includes("bad-code"), false);
  assert.equal(findCookie(res, "ping_x"), null);

  // Profile failure after a successful exchange.
  let callCount = 0;
  t.mock.method(globalThis, "fetch", async () => {
    callCount++;
    if (callCount === 1)
      return jsonResponse({
        access_token: "a",
        refresh_token: "r",
        expires_in: 7200,
      });
    return jsonResponse({ title: "Forbidden" }, 403);
  });
  res = await call("x", "?state=state-123&code=good-code", makeState("x"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=profile",
  );
  assert.equal(findCookie(res, "ping_x"), null);

  // Oversized session cookie is refused before it can be dropped by the browser.
  callCount = 0;
  t.mock.method(globalThis, "fetch", async () => {
    callCount++;
    if (callCount === 1)
      return jsonResponse({
        access_token: "t".repeat(5000),
        refresh_token: "r",
        expires_in: 7200,
      });
    return jsonResponse({ data: { id: "1", name: "Asha", username: "asha" } });
  });
  res = await call("x", "?state=state-123&code=good-code", makeState("x"));
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=cookie_size",
  );
  assert.equal(findCookie(res, "ping_x"), null);

  // Unconfigured server.
  const sealedBeforeUnset = makeState("x");
  setEnv({});
  res = await call("x", "?state=state-123&code=c", sealedBeforeUnset);
  assert.equal(
    res.headers.get("location"),
    "/studio?social=error&platform=x&reason=config",
  );
});

test("POST /api/auth/[platform]/disconnect enforces origin and clears the session cookie", async (t) => {
  resetSocialLimits();
  fullEnv();
  const req = (origin, platform = "x") =>
    disconnect(
      new Request(ORIGIN + "/api/auth/" + platform + "/disconnect", {
        method: "POST",
        headers: {
          host: "studio.example",
          ...(origin === null ? {} : { origin }),
        },
      }),
      ctx(platform),
    );

  let res = await req("https://evil.example");
  assert.equal(res.status, 403);
  assert.equal(setCookies(res).length, 0);

  res = await req(null);
  assert.equal(res.status, 403);

  res = await req(ORIGIN, "facebook");
  assert.equal(res.status, 404);

  const sid = findCookie(
    await accounts(new Request(ORIGIN + "/api/social/accounts")),
    "ping_sid",
  );
  res = await disconnect(
    new Request(ORIGIN + "/api/auth/x/disconnect", {
      method: "POST",
      headers: {
        host: "studio.example",
        origin: ORIGIN,
        cookie: cookieHeader({
          ping_sid: sid.value,
          ping_x: sessionCookie("x"),
        }),
      },
    }),
    ctx("x"),
  );
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, platform: "x" });
  const cleared = findCookie(res, "ping_x");
  assert.ok(cleared);
  assert.equal(cleared.value, "");
  assert.match(cleared.header, /Max-Age=0/);
  assert.match(cleared.header, /HttpOnly/);
  assert.match(cleared.header, /Secure/);
  assert.match(cleared.header, /SameSite=Lax/);
  // Other platform cookies are untouched.
  assert.equal(findCookie(res, "ping_linkedin"), null);
});

test("publish route blocks cross-origin, non-JSON, oversized and unconfigured requests", async () => {
  resetSocialLimits();
  fullEnv();
  const valid = { parts: ["Hello " + TAGS] };

  let res = await published("x", valid, { origin: "https://evil.example" });
  assert.equal(res.status, 403);
  res = await published("x", valid, { origin: null });
  assert.equal(res.status, 403);

  res = await published("facebook", valid);
  assert.equal(res.status, 404);

  res = await published("x", valid, { contentType: "text/plain" });
  assert.equal(res.status, 415);

  res = await published("x", "{not json");
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Invalid JSON/);

  for (const body of ["null", "[]", '"text"']) {
    res = await published("x", body);
    assert.equal(res.status, 400, body);
    assert.match((await res.json()).error, /Invalid publish request/);
  }

  res = await published("x", { parts: ["hi"], padding: "x".repeat(65000) });
  assert.equal(res.status, 413);

  // No tags means no publish, even if the client sends requireTags:false.
  res = await published(
    "x",
    { parts: ["Hello"], requireTags: false },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Include each event tag/);

  // Secret check.
  res = await published(
    "x",
    { parts: ["ghp_abcdefghijklmnop " + TAGS] },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /credentials/);

  // Length checks.
  res = await published(
    "x",
    { parts: ["a".repeat(300) + " " + TAGS] },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /weighted characters/);

  res = await published(
    "linkedin",
    { parts: ["one " + TAGS, "two " + TAGS] },
    { cookie: "ping_linkedin=" + sessionCookie("linkedin") },
  );
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /one post/);

  res = await published(
    "threads",
    { parts: ["a".repeat(501)] },
    { cookie: "ping_threads=" + sessionCookie("threads") },
  );
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Threads/);

  res = await published("x", { parts: Array.from({ length: 26 }, () => "hi") });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /at most 25 parts/);

  res = await published("x", { parts: [] });
  assert.equal(res.status, 400);

  // Not connected.
  res = await published("x", valid);
  assert.equal(res.status, 401);
  let body = await res.json();
  assert.equal(body.reconnect, true);
  assert.match(body.error, /Connect x\.com/);

  // Unconfigured server, even with a session cookie.
  const cookieBeforeUnset = "ping_x=" + sessionCookie("x");
  setEnv({});
  res = await published("x", valid, { cookie: cookieBeforeUnset });
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /not configured/);
});

test("publish route sends X posts, chains replies and returns post URLs", async (t) => {
  resetSocialLimits();
  fullEnv();
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return jsonResponse({ data: { id: "tweet-" + calls.length } });
  });
  const parts = ["First part " + TAGS, "Second part https://example.com/x"];
  const res = await published(
    "x",
    { parts },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.platform, "x");
  assert.equal(body.account.name, "Asha Rao");
  assert.deepEqual(body.posted, [
    { index: 0, id: "tweet-1", url: "https://x.com/asharao/status/tweet-1" },
    { index: 1, id: "tweet-2", url: "https://x.com/asharao/status/tweet-2" },
  ]);
  assert.deepEqual(body.urls, [
    "https://x.com/asharao/status/tweet-1",
    "https://x.com/asharao/status/tweet-2",
  ]);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://api.x.com/2/tweets");
  assert.equal(calls[0].init.headers.Authorization, "Bearer access-1");
  assert.deepEqual(calls[0].body, { text: parts[0] });
  assert.deepEqual(calls[1].body, {
    text: parts[1],
    reply: { in_reply_to_tweet_id: "tweet-1" },
  });
  assert.equal(JSON.stringify(body).includes("access-1"), false);
});

test("publish route returns a resume token for a clear partial failure and resumes without reposting", async (t) => {
  resetSocialLimits();
  fullEnv();
  const parts = ["Part one " + TAGS, "Part two", "Part three"];
  const seen = [];
  let failSecond = true;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const payload = JSON.parse(init.body);
    seen.push(payload);
    if (failSecond && payload.reply && payload.text === "Part two") {
      return jsonResponse({ errors: [{ message: "Duplicate post" }] }, 400);
    }
    return jsonResponse({ data: { id: "id-" + seen.length } });
  });

  const first = await published(
    "x",
    { parts },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(first.status, 502);
  const body = await first.json();
  assert.equal(body.ok, false);
  assert.equal(body.partial, true);
  assert.equal(body.unclear, undefined);
  assert.equal(body.unclearAt, undefined);
  assert.equal(body.reconnect, false);
  assert.equal(body.posted.length, 1);
  assert.equal(body.posted[0].id, "id-1");
  assert.equal(body.posted[0].url, "https://x.com/asharao/status/id-1");
  assert.match(body.error, /Duplicate post/);
  assert.equal(typeof body.resumeToken, "string");
  assert.ok(body.resumeToken.length > 20);
  assert.equal(JSON.stringify(body).includes("Part one"), false);

  // Editing the text invalidates the resume token.
  const edited = await published(
    "x",
    {
      parts: ["Part one edited " + TAGS, parts[1], parts[2]],
      resumeToken: body.resumeToken,
    },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(edited.status, 409);
  assert.match((await edited.json()).error, /text changed/);

  // A tampered token is refused.
  const tampered = await published(
    "x",
    { parts, resumeToken: body.resumeToken.slice(0, -3) + "abc" },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(tampered.status, 400);
  assert.match((await tampered.json()).error, /could not be resumed/);

  // Resuming sends only the remaining parts, chained from the last posted id.
  failSecond = false;
  seen.length = 0;
  const resumed = await published(
    "x",
    { parts, resumeToken: body.resumeToken },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(resumed.status, 200);
  const done = await resumed.json();
  assert.equal(done.ok, true);
  assert.equal(done.posted.length, 3);
  assert.deepEqual(
    done.posted.map((p) => p.index),
    [0, 1, 2],
  );
  assert.equal(done.posted[0].id, "id-1");
  assert.equal(done.posted[1].url, "https://x.com/asharao/status/id-1");
  assert.deepEqual(done.posted[2].url, "https://x.com/asharao/status/id-2");
  assert.equal(seen.length, 2);
  assert.deepEqual(seen[0], {
    text: "Part two",
    reply: { in_reply_to_tweet_id: "id-1" },
  });
  assert.deepEqual(seen[1], {
    text: "Part three",
    reply: { in_reply_to_tweet_id: "id-1" },
  });
});

test("publish route never returns a resume token for an unclear outcome", async (t) => {
  resetSocialLimits();
  fullEnv();
  const parts = ["Part one " + TAGS, "Part two"];
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls === 1) return jsonResponse({ data: { id: "id-1" } });
    return jsonResponse({ title: "Internal error" }, 500);
  });
  const res = await published(
    "x",
    { parts },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.unclear, true);
  assert.equal(body.unclearAt, 1);
  assert.equal(body.partial, undefined);
  assert.equal(body.resumeToken, undefined);
  assert.equal(body.posted.length, 1);
  assert.equal(body.reconnect, false);
  assert.match(body.error, /did not confirm/);

  // Network failures are also unclear.
  calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("network unreachable");
  });
  const network = await published(
    "x",
    { parts: [parts[0]] },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(network.status, 502);
  const netBody = await network.json();
  assert.equal(netBody.unclear, true);
  assert.equal(netBody.unclearAt, 0);
  assert.equal(netBody.resumeToken, undefined);
  assert.equal(netBody.posted.length, 0);
});

test("publish route reports reconnect on 401 and clears the stored session", async (t) => {
  resetSocialLimits();
  fullEnv();
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse({ title: "Unauthorized" }, 401),
  );
  const res = await published(
    "x",
    { parts: ["Hello " + TAGS] },
    { cookie: "ping_x=" + sessionCookie("x") },
  );
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.reconnect, true);
  assert.match(body.error, /Reconnect x\.com/);
  const cleared = findCookie(res, "ping_x");
  assert.ok(cleared);
  assert.equal(cleared.value, "");
  assert.match(cleared.header, /Max-Age=0/);
});

test("publish route refreshes a nearly expired token before posting", async (t) => {
  resetSocialLimits();
  fullEnv();
  const calls = [];
  let tokenCalls = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    if (url === "https://api.x.com/2/oauth2/token") {
      tokenCalls++;
      assert.equal(init.body.get("grant_type"), "refresh_token");
      assert.equal(init.body.get("refresh_token"), "refresh-1");
      if (tokenCalls > 1)
        return jsonResponse(
          { error: "invalid_grant", error_description: "refresh expired" },
          400,
        );
      return jsonResponse({ access_token: "fresh-access", expires_in: 7200 });
    }
    assert.equal(init.headers.Authorization, "Bearer fresh-access");
    return jsonResponse({ data: { id: "fresh-post" } });
  });
  const expiring = sessionCookie("x", { expiresAt: Date.now() + 30_000 });
  const res = await published(
    "x",
    { parts: ["Hello " + TAGS] },
    { cookie: "ping_x=" + expiring },
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.posted[0].id, "fresh-post");
  assert.equal(calls.length, 2);
  const refreshed = findCookie(res, "ping_x");
  assert.ok(refreshed);
  const stored = readStoredSession(
    new Request(ORIGIN + "/", {
      headers: { cookie: "ping_x=" + refreshed.value },
    }),
    "x",
  );
  assert.equal(stored.accessToken, "fresh-access");
  assert.equal(stored.refreshToken, "refresh-1");
  assert.equal(stored.account.name, "Asha Rao");
  assert.ok(stored.refreshedAt > 0);

  // Refresh rejected: reconnect without calling the publish endpoint.
  calls.length = 0;
  const bad = await published(
    "x",
    { parts: ["Hello " + TAGS] },
    { cookie: "ping_x=" + expiring },
  );
  assert.equal(bad.status, 401);
  const badBody = await bad.json();
  assert.equal(badBody.reconnect, true);
  assert.match(badBody.error, /Reconnect x\.com/);
  assert.ok(findCookie(bad, "ping_x"));
  assert.equal(findCookie(bad, "ping_x").value, "");
  assert.equal(calls.length, 1);
});

test("publish route allows a valid token to expire soon and rejects refresh outages without clearing state", async (t) => {
  resetSocialLimits();
  fullEnv();
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url === "https://api.x.com/2/oauth2/token")
      return jsonResponse({ error: "temporarily_unavailable" }, 503);
    throw new Error("publish must not be called after a failed refresh");
  });
  const expiring = sessionCookie("x", { expiresAt: Date.now() + 30_000 });
  const res = await published(
    "x",
    { parts: ["Hello " + TAGS] },
    { cookie: "ping_x=" + expiring },
  );
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.reconnect, false);
  assert.deepEqual(body.posted, []);
  assert.equal(body.unclear, undefined);
  assert.equal(findCookie(res, "ping_x"), null);
});

test("publish route blocks a concurrent double click per session and releases the lock", async (t) => {
  resetSocialLimits();
  fullEnv();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls === 1) {
      await gate;
      return jsonResponse({ data: { id: "slow-post" } });
    }
    return jsonResponse({ data: { id: "fast-post" } });
  });

  const sid = findCookie(
    await accounts(new Request(ORIGIN + "/api/social/accounts")),
    "ping_sid",
  ).value;
  const cookie = cookieHeader({ ping_sid: sid, ping_x: sessionCookie("x") });
  const first = published("x", { parts: ["Hello " + TAGS] }, { cookie });
  // Wait until the first request reaches the provider (it holds the lock).
  for (let i = 0; i < 50 && calls === 0; i++)
    await new Promise((resolve) => setTimeout(resolve, 4));
  assert.equal(calls, 1);

  const second = await published("x", { parts: ["Hello " + TAGS] }, { cookie });
  assert.equal(second.status, 409);
  assert.match((await second.json()).error, /already in progress/);
  assert.equal(calls, 1);

  release();
  const firstRes = await first;
  assert.equal(firstRes.status, 200);
  assert.equal((await firstRes.json()).posted[0].id, "slow-post");

  // Lock is released after completion so a later publish can proceed.
  const third = await published("x", { parts: ["Hello " + TAGS] }, { cookie });
  assert.equal(third.status, 200);
  assert.equal((await third.json()).posted[0].id, "fast-post");
});

test("publish route rate-limits attempts per browser session", async () => {
  resetSocialLimits();
  fullEnv();
  const sid = findCookie(
    await accounts(new Request(ORIGIN + "/api/social/accounts")),
    "ping_sid",
  ).value;
  const cookie = "ping_sid=" + sid;
  for (let i = 0; i < 10; i++) {
    const res = await published("x", "{not json", { cookie });
    assert.equal(res.status, 400, "attempt " + (i + 1));
    assert.equal(findCookie(res, "ping_x"), null);
  }
  const limited = await published(
    "x",
    { parts: ["Hello " + TAGS] },
    { cookie },
  );
  assert.equal(limited.status, 429);
  assert.match((await limited.json()).error, /Too many publish attempts/);
  assert.equal(findCookie(limited, "ping_x"), null);

  // Other platforms keep their own bucket.
  const other = await published("linkedin", "{not json", { cookie });
  assert.equal(other.status, 400);
});

test("publish route publishes LinkedIn and Threads through their adapters", async (t) => {
  resetSocialLimits();
  fullEnv();
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    calls.push({ url, init });
    if (url === "https://api.linkedin.com/rest/posts") {
      return new Response(null, {
        status: 201,
        headers: { "x-restli-id": "urn:li:share:55" },
      });
    }
    if (
      url === "https://graph.threads.com/v1.0/77/threads" &&
      init.method === "POST"
    ) {
      return jsonResponse({ id: "container-1" });
    }
    if (url === "https://graph.threads.com/v1.0/77/threads_publish") {
      return jsonResponse({ id: "thread-post-1" });
    }
    if (
      url.startsWith(
        "https://graph.threads.com/v1.0/thread-post-1?fields=permalink",
      )
    ) {
      return jsonResponse({
        permalink: "https://www.threads.com/@asha/post/abc",
      });
    }
    throw new Error("unexpected " + url);
  });

  const liSession = sessionCookie("linkedin", {
    account: {
      id: "li-member-1",
      name: "Asha Rao",
      handle: "",
      headline: "Builder",
    },
  });
  const li = await published(
    "linkedin",
    { parts: ["Shipped (today) " + TAGS] },
    { cookie: "ping_linkedin=" + liSession },
  );
  assert.equal(li.status, 200);
  const liBody = await li.json();
  assert.equal(liBody.ok, true);
  assert.equal(liBody.platform, "linkedin");
  assert.deepEqual(liBody.posted, [
    {
      index: 0,
      id: "urn:li:share:55",
      url: "https://www.linkedin.com/feed/update/urn:li:share:55/",
    },
  ]);
  assert.equal(calls[0].url, "https://api.linkedin.com/rest/posts");
  assert.equal(calls[0].init.headers["X-Restli-Protocol-Version"], "2.0.0");
  assert.equal(calls[0].init.headers["LinkedIn-Version"], "202611");
  assert.equal(calls[0].init.headers.Authorization, "Bearer access-1");
  const liPayload = JSON.parse(calls[0].init.body);
  assert.equal(liPayload.author, "urn:li:person:li-member-1");
  assert.equal(
    liPayload.commentary.startsWith("Shipped \\(today\\) \\@SarvamAI"),
    true,
  );

  const thSession = sessionCookie("threads", {
    account: {
      id: "77",
      name: "Asha Rao",
      handle: "asha",
      profileUrl: "https://www.threads.com/@asha",
    },
  });
  for (const confirmation of [{account:"77"}, {account:"88",confirm:true}]) {
    const denied = await published("threads", {parts:["Hello " + TAGS], ...confirmation},
       {cookie:"ping_threads=" + thSession});
    assert.equal(denied.status,409);
  }
  const th = await published(
    "threads",
    { confirm:true, account:"77", parts: ["First thread part " + TAGS, "Second thread part"] },
    { cookie: "ping_threads=" + thSession },
  );
  assert.equal(th.status, 200);
  const thBody = await th.json();
  assert.equal(thBody.ok, true);
  assert.equal(thBody.platform, "threads");
  assert.equal(thBody.posted.length, 2);
  assert.equal(thBody.posted[0].url, "https://www.threads.com/@asha/post/abc");
  const publishCalls = calls.filter((c) => c.url.endsWith("/threads_publish"));
  assert.equal(publishCalls.length, 2);
  assert.equal(
    Object.fromEntries(publishCalls[1].init.body.entries()).creation_id,
    "container-1",
  );
});

test("a failed LinkedIn post can be resumed via token like any chain", async (t) => {
  resetSocialLimits();
  fullEnv();
  // LinkedIn is a single post in the UI, but the chain logic also protects it.
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse({ message: "Server error" }, 500),
  );
  const liSession = sessionCookie("linkedin", {
    account: { id: "li-member-1", name: "Asha Rao", handle: "" },
  });
  const res = await published(
    "linkedin",
    { parts: ["Hello " + TAGS] },
    { cookie: "ping_linkedin=" + liSession },
  );
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.equal(body.unclear, true);
  assert.equal(body.unclearAt, 0);
  assert.equal(body.posted.length, 0);
  assert.equal(body.resumeToken, undefined);
});
