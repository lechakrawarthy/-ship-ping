import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { start, callback, status, disconnect, publish } from "../lib/linkedin.ts";

const origin = "http://localhost:3123";
Object.assign(process.env, {
  LINKEDIN_CLIENT_ID: "test-id",
  LINKEDIN_CLIENT_SECRET: "test-value",
  LINKEDIN_REDIRECT_URI: origin + "/api/auth/linkedin/callback",
  SOCIAL_TOKEN_KEY: randomBytes(32).toString("base64"),
});
const req = (path, headers = {}, method = "GET") =>
  new Request(origin + path, { method, headers: { host: "localhost:3123", ...headers } });
const pair = (res, name) =>
  res.headers.getSetCookie().find((c) => c.startsWith(name + "="))?.split(";")[0];

function mockLinkedIn(name, expiresIn = 3600) {
  globalThis.fetch = async (url) =>
    String(url).includes("accessToken")
      ? Response.json({ access_token: "mock-" + name, expires_in: expiresIn })
      : Response.json({ sub: name, name });
}

async function login(name, expiresIn) {
  mockLinkedIn(name, expiresIn);
  const begun = start(req("/api/auth/linkedin/start"));
  const state = new URL(begun.headers.get("location")).searchParams.get("state");
  return callback(
    req("/api/auth/linkedin/callback?code=c&state=" + state, { cookie: pair(begun, "li_state") }),
  );
}
const read = (cookie) => status(req("/api/auth/linkedin/status", { cookie })).json();

test("two browsers each see only their own account", async () => {
  const a = pair(await login("Asha"), "li_session");
  const b = pair(await login("Ben"), "li_session");
  assert.equal((await read(a)).name, "Asha");
  assert.equal((await read(b)).name, "Ben");
  assert.ok(!a.includes("mock-Asha"));
  assert.ok(!JSON.stringify(await read(a)).includes("mock-"));
});

test("wrong state, missing state cookie and denial do not connect", async () => {
  mockLinkedIn("x");
  const begun = start(req("/s"));
  const cookie = pair(begun, "li_state");
  const state = new URL(begun.headers.get("location")).searchParams.get("state");
  for (const [query, headers] of [
    ["code=c&state=wrong", { cookie }],
    ["code=c&state=" + state, {}],
    ["error=user_cancelled_login&state=" + state, { cookie }],
  ]) {
    const res = await callback(req("/c?" + query, headers));
    assert.match(res.headers.get("location"), /linkedin=failed/);
    assert.equal(pair(res, "li_session"), undefined);
  }
});

test("expired or edited sessions are not connected", async () => {
  const expired = pair(await login("Old", 0), "li_session");
  assert.equal((await read(expired)).connected, false);
  const good = pair(await login("Asha"), "li_session");
  const edited = good.slice(0, -4) + (good.endsWith("AAAA") ? "BBBB" : "AAAA");
  assert.equal((await read(edited)).connected, false);
});

test("127.0.0.1 is moved to the registered host", () => {
  const res = start(req("/api/auth/linkedin/start", { host: "127.0.0.1:3123" }));
  assert.equal(res.headers.get("location"), origin + "/api/auth/linkedin/start");
});

test("disconnect needs the right origin and clears the session", () => {
  assert.equal(disconnect(req("/d", { origin: "https://evil.example" }, "POST")).status, 403);
  const res = disconnect(req("/d", { origin }, "POST"));
  assert.match(res.headers.getSetCookie()[0], /li_session=;.*Max-Age=0/);
});

const TAGS = "@SarvamAI @SarvamForDevs #SarvamYearEndHackathon";

const publishRequest = (cookie, body, headers = {}) =>
  new Request(origin + "/api/publish/linkedin", {
    method: "POST",
    headers: {
      host: "localhost:3123",
      origin,
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

test("publishing needs the flag, a live session and clean tagged text", async () => {
  const cookie = pair(await login("Asha"), "li_session");
  const previous = process.env.LINKEDIN_PUBLISHING;
  try {
    delete process.env.LINKEDIN_PUBLISHING;
    let res = await publish(publishRequest(cookie, { text: "Hello " + TAGS }));
    assert.equal(res.status, 503);
    assert.match((await res.json()).error, /not enabled/);

    process.env.LINKEDIN_PUBLISHING = "on";
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return Response.json({ message: "should not send" }, { status: 500 });
    };

    res = await publish(
      publishRequest(cookie, { text: "Hello " + TAGS }, { origin: "https://evil.example" }),
    );
    assert.equal(res.status, 403);
    res = await publish(
      publishRequest(cookie, { text: "Hello " + TAGS }, { "content-type": "text/plain" }),
    );
    assert.equal(res.status, 415);
    res = await publish(publishRequest(cookie, "{not json"));
    assert.equal(res.status, 400);

    res = await publish(publishRequest(cookie, { text: "Hello" }));
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /event tag/);

    res = await publish(publishRequest(cookie, { text: "ghp_abcdefghijklmnop " + TAGS }));
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /credentials/);

    res = await publish(publishRequest(cookie, {}));
    assert.equal(res.status, 400);

    res = await publish(publishRequest(null, { text: "Hello " + TAGS }));
    assert.equal(res.status, 401);
    assert.equal((await res.json()).reconnect, true);
    assert.equal(calls, 0);
  } finally {
    if (previous === undefined) delete process.env.LINKEDIN_PUBLISHING;
    else process.env.LINKEDIN_PUBLISHING = previous;
  }
});

test("publishes the exact text as a personal LinkedIn post", async () => {
  process.env.LINKEDIN_PUBLISHING = "on";
  const cookie = pair(await login("Asha"), "li_session");
  const posts = [];
  globalThis.fetch = async (url, init = {}) => {
    if (url === "https://api.linkedin.com/rest/posts") {
      posts.push({ url, init });
      return new Response(null, {
        status: 201,
        headers: { "x-restli-id": "urn:li:share:99" },
      });
    }
    throw new Error("unexpected " + url);
  };

  const text = "Shipped (today) @SarvamAI @SarvamForDevs #SarvamYearEndHackathon";
  const account = (await read(cookie)).id;
  for (const body of [{ text, account }, { text, confirm: true, account: "other" }]) {
    const rejected = await publish(publishRequest(cookie, body));
    assert.equal(rejected.status, 409);
    assert.equal(posts.length, 0);
  }
  const res = await publish(publishRequest(cookie, { text, confirm: true, account }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.platform, "linkedin");
  assert.deepEqual(body.posted, [
    {
      index: 0,
      id: "urn:li:share:99",
      url: "https://www.linkedin.com/feed/update/urn:li:share:99/",
    },
  ]);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].init.headers.Authorization, "Bearer mock-Asha");
  assert.equal(posts[0].init.headers["LinkedIn-Version"], "202611");
  assert.equal(posts[0].init.headers["X-Restli-Protocol-Version"], "2.0.0");
  const payload = JSON.parse(posts[0].init.body);
  assert.equal(payload.author, "urn:li:person:Asha");
  assert.equal(payload.commentary.startsWith("Shipped \\(today\\) \\@SarvamAI"), true);
});

test("upstream LinkedIn failures never invite an automatic retry", async () => {
  process.env.LINKEDIN_PUBLISHING = "on";
  const cookie = pair(await login("Asha"), "li_session");
  const account = (await read(cookie)).id;
  const send = () => publish(publishRequest(cookie, { text: "Hello " + TAGS, confirm: true, account }));

  globalThis.fetch = async () =>
    Response.json({ message: "Server error" }, { status: 500 });
  let res = await send();
  assert.equal(res.status, 502);
  let body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.unclear, true);

  globalThis.fetch = async () =>
    Response.json({ message: "expired" }, { status: 401 });
  res = await send();
  assert.equal(res.status, 401);
  body = await res.json();
  assert.equal(body.reconnect, true);
  assert.match(res.headers.getSetCookie().join("\n"), /li_session=;.*Max-Age=0/);
});

test("status reports the profile display fields and publish flag", async () => {
  process.env.LINKEDIN_PUBLISHING = "on";
  globalThis.fetch = async (url) =>
    String(url).includes("accessToken")
      ? Response.json({ access_token: "mock-token", expires_in: 3600 })
      : Response.json({
          sub: "mem-1",
          name: "Asha Rao",
          picture: "https://media.example/a.jpg",
          headline: "Builder",
        });
  const begun = start(req("/api/auth/linkedin/start"));
  const state = new URL(begun.headers.get("location")).searchParams.get("state");
  const res = await callback(
    req("/api/auth/linkedin/callback?code=c&state=" + state, {
      cookie: pair(begun, "li_state"),
    }),
  );
  const cookie = pair(res, "li_session");
  const info = await read(cookie);
  assert.equal(info.configured, true);
  assert.equal(info.connected, true);
  assert.equal(info.publishEnabled, true);
  assert.equal(info.avatar, "https://media.example/a.jpg");
  assert.equal(info.headline, "Builder");
  delete process.env.LINKEDIN_PUBLISHING;
  assert.equal((await read(cookie)).publishEnabled, false);
  process.env.LINKEDIN_PUBLISHING = "on";
});
