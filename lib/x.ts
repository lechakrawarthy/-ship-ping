// Server only: X login (OAuth 2.0 with PKCE) and single-post publishing.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import twitter from "twitter-text";
import { secret } from "./ping.ts";
import { tokenKey } from "./social/vault.ts";

const STATE = "x_state";
const SESSION = "x_session";
const LAST = "x_last"; // blocks posting the same text twice in 10 minutes
const REQUIRED = ["X_CLIENT_ID", "X_CLIENT_SECRET", "X_REDIRECT_URI", "SOCIAL_TOKEN_KEY"];

const env = (name: string) => process.env[name]?.trim() ?? "";

function problems(): string[] {
  const bad = REQUIRED.filter((n) => !env(n));
  if (env("SOCIAL_TOKEN_KEY") && !tokenKey()) bad.push("SOCIAL_TOKEN_KEY");
  const uri = env("X_REDIRECT_URI");
  if (uri && !URL.canParse(uri)) bad.push("X_REDIRECT_URI");
  return [...new Set(bad)];
}

const redirectUri = () => new URL(env("X_REDIRECT_URI"));
const key = () => tokenKey() as Buffer;
const hashOf = (value: string) => createHash("sha256").update(value).digest("hex");
const basic = () =>
  "Basic " + Buffer.from(env("X_CLIENT_ID") + ":" + env("X_CLIENT_SECRET")).toString("base64");

/** Who may post. Every post is billed to the site owner, so the default is nobody. */
function mayPublish(username: string) {
  if (env("X_PUBLISHING") !== "on") return false;
  const list = env("X_ALLOWED_HANDLES").toLowerCase().split(/[\s,@]+/).filter(Boolean);
  return list.includes("*") || list.includes(username.toLowerCase());
}

function seal(name: string, data: object) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(name));
  const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function open(req: Request, name: string): any {
  const found = (req.headers.get("cookie") ?? "")
    .split(/;\s*/)
    .find((c) => c.startsWith(name + "="));
  if (!found) return null;
  try {
    const raw = Buffer.from(found.slice(name.length + 1), "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAAD(Buffer.from(name));
    decipher.setAuthTag(raw.subarray(12, 28));
    const data = JSON.parse(
      Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString(),
    );
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function cookie(name: string, value: string, maxAge: number) {
  const secure = redirectUri().protocol === "https:" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const sameOrigin = (req: Request) => req.headers.get("origin") === redirectUri().origin;

export function start(req: Request) {
  if (problems().length) return json({ error: "x.com is not set up." }, 503);
  const uri = redirectUri();
  const host = req.headers.get("host");
  if (host && host !== uri.host) return redirect(uri.origin + "/api/auth/x/start");

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL("https://x.com/i/oauth2/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env("X_CLIENT_ID"),
    redirect_uri: env("X_REDIRECT_URI"),
    scope: "tweet.read tweet.write users.read",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  const value = seal(STATE, { state, verifier, exp: Date.now() + 600_000 });
  return redirect(url.toString(), [cookie(STATE, value, 600)]);
}

export async function callback(req: Request) {
  if (problems().length) return json({ error: "x.com is not set up." }, 503);
  const query = new URL(req.url).searchParams;
  const saved = open(req, STATE);
  const clear = cookie(STATE, "", 0);
  const back = (result: string, extra: string[] = []) =>
    redirect(`${redirectUri().origin}/studio?x=${result}`, [clear, ...extra]);
  const fail = (reason: string) => {
    console.error("X connect failed:", reason); // a short code, never a token
    return back("failed&reason=" + reason);
  };

  if (!saved || query.get("state") !== saved.state) return fail("state_mismatch");
  const denied = query.get("error");
  if (denied) return fail(denied.replace(/[^a-z_]/gi, "").slice(0, 40) || "denied");
  const code = query.get("code");
  if (!code) return fail("no_code");

  try {
    const res = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers: {
        Authorization: basic(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: env("X_CLIENT_ID"),
        redirect_uri: env("X_REDIRECT_URI"),
        code_verifier: saved.verifier,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return fail("token_" + res.status);
    const token = await res.json();
    if (typeof token.access_token !== "string") return fail("token_missing");

    const who = await fetch("https://api.x.com/2/users/me", {
      headers: { Authorization: "Bearer " + token.access_token },
      signal: AbortSignal.timeout(15000),
    });
    if (!who.ok) return fail("profile_" + who.status);
    const { data } = await who.json();

    const seconds = Math.max(0, Math.floor(Number(token.expires_in) || 0));
    const value = seal(SESSION, {
      token: token.access_token,
      id: String(data.id),
      username: String(data.username),
      exp: Date.now() + seconds * 1000,
    });
    if (value.length > 3800) return fail("cookie_too_large");
    return back("connected", [cookie(SESSION, value, seconds)]);
  } catch {
    return fail("network");
  }
}

export function status(req: Request) {
  const missing = problems();
  if (missing.length) {
    const local = process.env.NODE_ENV !== "production";
    return json({ configured: false, missing: local ? missing : [] });
  }
  const session = open(req, SESSION);
  return json({
    configured: true,
    connected: !!session,
    name: session ? "@" + session.username : null,
    id: session ? hashOf(session.id).slice(0, 12) : null,
    publishing: session ? mayPublish(session.username) : false,
  });
}

export async function disconnect(req: Request) {
  if (problems().length) return json({ error: "x.com is not set up." }, 503);
  if (!sameOrigin(req)) return json({ error: "Wrong origin." }, 403);
  const session = open(req, SESSION);
  if (session) {
    // Best effort: the local session is cleared even if X cannot be reached.
    await fetch("https://api.x.com/2/oauth2/revoke", {
      method: "POST",
      headers: {
        Authorization: basic(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ token: session.token, token_type_hint: "access_token" }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => {});
  }
  const res = json({ connected: false });
  res.headers.append("Set-Cookie", cookie(SESSION, "", 0));
  return res;
}

const inFlight = new Set<string>();

export async function publish(req: Request) {
  if (problems().length) return json({ error: "x.com is not set up." }, 503);
  if (!sameOrigin(req)) return json({ error: "Wrong origin." }, 403);
  const session = open(req, SESSION);
  if (!session) return json({ error: "Connect x.com again." }, 401);
  if (!mayPublish(session.username))
    return json({ error: "Posting is not enabled for this account." }, 403);

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (body?.confirm !== true || body?.account !== hashOf(session.id).slice(0, 12))
    return json({ error: "Confirm the post again. The account may have changed." }, 409);
  if (!twitter.parseTweet(text).valid)
    return json({ error: "The post is empty or over 280 characters." }, 400);
  if (secret(text)) return json({ error: "Remove possible credentials first." }, 400);

  const hash = hashOf(session.id + "\n" + text);
  if (inFlight.has(hash) || open(req, LAST)?.hash === hash)
    return json({ error: "This text was just sent. Check your x.com profile." }, 409);
  inFlight.add(hash);

  const remember = (res: Response) => {
    const value = seal(LAST, { hash, exp: Date.now() + 600_000 });
    res.headers.append("Set-Cookie", cookie(LAST, value, 600));
    return res;
  };
  const unclear = () =>
    remember(
      json(
        {
          error: "The result is unclear. Check your x.com profile before trying again.",
          unclear: true,
        },
        502,
      ),
    );

  try {
    const res = await fetch("https://api.x.com/2/tweets", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + session.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 401) {
      const out = json({ error: "x.com access expired. Connect again." }, 401);
      out.headers.append("Set-Cookie", cookie(SESSION, "", 0));
      return out;
    }
    if (res.ok) {
      const id = (await res.json().catch(() => null))?.data?.id;
      return remember(
        json({ url: id ? `https://x.com/${session.username}/status/${id}` : null }),
      );
    }
    console.error("X publish failed:", res.status);
    if (res.status >= 400 && res.status < 500)
      return json({ error: `x.com rejected the post (${res.status}).` }, 502);
    return unclear();
  } catch {
    return unclear();
  } finally {
    inFlight.delete(hash);
  }
}
