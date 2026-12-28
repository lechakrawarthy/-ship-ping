import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { start, callback, status, disconnect, publish } from "../lib/x.ts";

const origin = "http://127.0.0.1:3123";
Object.assign(process.env, {
  X_CLIENT_ID: "test-id",
  X_CLIENT_SECRET: "test-value",
  X_REDIRECT_URI: origin + "/api/auth/x/callback",
  SOCIAL_TOKEN_KEY: randomBytes(32).toString("base64"),
});
const req = (path, headers = {}, method = "GET", body) =>
  new Request(origin + path, { method, headers: { host: "127.0.0.1:3123", ...headers }, body });
const pair = (res, name) =>
  res.headers.getSetCookie().find((c) => c.startsWith(name + "="))?.split(";")[0];

async function login() {
  const begun = start(req("/s"));
  const url = new URL(begun.headers.get("location"));
  let verifier;
  globalThis.fetch = async (to, init) => {
    if (!String(to).includes("oauth2/token"))
      return Response.json({ data: { id: "7", username: "Asha" } });
    verifier = init.body.get("code_verifier");
    return Response.json({ access_token: "mock-token", expires_in: 7200 });
  };
  const res = await callback(
    req("/c?code=c&state=" + url.searchParams.get("state"), { cookie: pair(begun, "x_state") }),
  );
  assert.equal(
    createHash("sha256").update(verifier).digest("base64url"),
    url.searchParams.get("code_challenge"),
  );
  return pair(res, "x_session");
}
const read = (cookie) => status(req("/st", { cookie })).json();
const send = (cookie, body, from = origin) =>
  publish(req("/p", { cookie, origin: from }, "POST", JSON.stringify(body)));

test("connect uses PKCE and keeps the token out of responses", async () => {
  const cookie = await login();
  const seen = await read(cookie);
  assert.equal(seen.name, "@Asha");
  assert.ok(!cookie.includes("mock-token") && !JSON.stringify(seen).includes("mock-token"));
});

test("wrong state does not connect", async () => {
  const begun = start(req("/s"));
  const res = await callback(req("/c?code=c&state=no", { cookie: pair(begun, "x_state") }));
  assert.match(res.headers.get("location"), /x=failed&reason=state_mismatch/);
});

test("only allowed accounts post, once", async () => {
  const cookie = await login();
  const account = (await read(cookie)).id;
  const good = { text: "Shipped it", account, confirm: true };
  let calls = 0;
  globalThis.fetch = async () => (calls++, Response.json({ data: { id: "99" } }, { status: 201 }));
  assert.equal((await send(cookie, good)).status, 403); // off by default
  process.env.X_PUBLISHING = "on";
  process.env.X_ALLOWED_HANDLES = "someoneelse";
  assert.equal((await send(cookie, good)).status, 403);
  process.env.X_ALLOWED_HANDLES = "@asha";
  assert.equal((await send(cookie, good, "https://evil.example")).status, 403);
  assert.equal((await send(cookie, { ...good, text: "x".repeat(281) })).status, 400);
  assert.equal(calls, 0);
  const res = await send(cookie, good);
  assert.match((await res.json()).url, /x\.com\/Asha\/status\/99/);
  assert.equal((await send(cookie + "; " + pair(res, "x_last"), good)).status, 409);
  assert.equal(calls, 1);
});

test("disconnect checks origin and clears the session", async () => {
  const cookie = await login();
  globalThis.fetch = async () => new Response(null);
  assert.equal((await disconnect(req("/d", { cookie, origin: "https://evil.example" }, "POST"))).status, 403);
  const res = await disconnect(req("/d", { cookie, origin }, "POST"));
  assert.match(res.headers.getSetCookie()[0], /x_session=;.*Max-Age=0/);
});
