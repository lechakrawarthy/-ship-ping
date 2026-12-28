// Server only: LinkedIn login (OAuth 2.0 authorization code flow) and direct
// publishing for the Studio. Never import this from a client component.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getConfig } from "./social/config.ts";
import { ensureSession } from "./social/http.ts";
import {
  acquirePublishLock,
  LIMITS,
  rateLimit,
  releasePublishLock,
} from "./social/limit.ts";
import { linkedinAdapter } from "./social/linkedin.ts";
import { validatePublishParts } from "./social/publish.ts";

const STATE = "li_state";
const SESSION = "li_session";
const REQUIRED = [
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
  "LINKEDIN_REDIRECT_URI",
  "SOCIAL_TOKEN_KEY",
] as const;

const env = (name: string) => process.env[name]?.trim() ?? "";

/** Publishing is opt-in on the server; connecting works without it. */
export const publishingEnabled = () => env("LINKEDIN_PUBLISHING").toLowerCase() === "on";

/** Names (never values) of settings that are absent or malformed. */
function problems(): string[] {
  const bad: string[] = REQUIRED.filter((n) => !env(n));
  const key = env("SOCIAL_TOKEN_KEY");
  if (key && Buffer.from(key, "base64").length !== 32) bad.push("SOCIAL_TOKEN_KEY");
  const uri = env("LINKEDIN_REDIRECT_URI");
  if (uri && !URL.canParse(uri)) bad.push("LINKEDIN_REDIRECT_URI");
  return bad;
}

const redirectUri = () => new URL(env("LINKEDIN_REDIRECT_URI"));
const key = () => Buffer.from(env("SOCIAL_TOKEN_KEY"), "base64");

// AES-256-GCM. The cookie name is authenticated too, so values cannot be swapped.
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

const json = (body: object, status = 200, cookies: string[] = []) => {
  const res = Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
  for (const value of cookies) res.headers.append("Set-Cookie", value);
  return res;
};

const MAX_PUBLISH_BODY = 32000;

export function start(req: Request) {
  if (problems().length) return json({ error: "LinkedIn is not set up." }, 503);
  const uri = redirectUri();
  // Cookies belong to one host. Move 127.0.0.1 visitors to the registered host first.
  const host = req.headers.get("host");
  if (host && host !== uri.host) return redirect(uri.origin + "/api/auth/linkedin/start");

  const state = randomBytes(24).toString("base64url");
  const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env("LINKEDIN_CLIENT_ID"),
    redirect_uri: env("LINKEDIN_REDIRECT_URI"),
    state,
    scope: "openid profile w_member_social",
  }).toString();
  const value = seal(STATE, { state, exp: Date.now() + 600_000 });
  return redirect(url.toString(), [cookie(STATE, value, 600)]);
}

export async function callback(req: Request) {
  if (problems().length) return json({ error: "LinkedIn is not set up." }, 503);
  const query = new URL(req.url).searchParams;
  const saved = open(req, STATE);
  const clear = cookie(STATE, "", 0);
  const back = (result: string, extra: string[] = []) =>
    redirect(`${redirectUri().origin}/studio?linkedin=${result}`, [clear, ...extra]);
  const fail = (reason: string) => {
    console.error("LinkedIn connect failed:", reason); // a short code, never a token
    return back("failed&reason=" + reason);
  };

  if (!saved || query.get("state") !== saved.state) return fail("state_mismatch");
  const denied = query.get("error");
  if (denied) return fail(denied.replace(/[^a-z_]/gi, "").slice(0, 40) || "denied");
  const code = query.get("code");
  if (!code) return fail("no_code");

  try {
    const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: env("LINKEDIN_CLIENT_ID"),
        client_secret: env("LINKEDIN_CLIENT_SECRET"),
        redirect_uri: env("LINKEDIN_REDIRECT_URI"),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return fail("token_" + res.status);
    const token = await res.json();
    if (typeof token.access_token !== "string") return fail("token_missing");

    const who = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + token.access_token },
      signal: AbortSignal.timeout(15000),
    });
    if (!who.ok) return fail("profile_" + who.status);
    const profile = await who.json();

    const seconds = Math.max(0, Math.floor(Number(token.expires_in) || 0));
    const picture =
      typeof profile.picture === "string" && /^https?:\/\//i.test(profile.picture)
        ? profile.picture.slice(0, 500)
        : undefined;
    const headline =
      typeof profile.headline === "string"
        ? profile.headline.slice(0, 200)
        : undefined;
    const value = seal(SESSION, {
      token: token.access_token,
      sub: String(profile.sub),
      name: String(profile.name ?? "LinkedIn member").slice(0, 100),
      avatar: picture,
      headline,
      exp: Date.now() + seconds * 1000,
    });
    if (value.length > 3800) return fail("cookie_too_large");
    return back("connected", [cookie(SESSION, value, seconds)]);
  } catch {
    return fail("network");
  }
}

function accountId(sub: string) {
  return createHash("sha256").update(sub).digest("hex").slice(0, 12);
}

export function status(req: Request) {
  const missing = problems();
  if (missing.length) {
    // Setting names are only useful to the developer, so hide them in production.
    const local = process.env.NODE_ENV !== "production";
    return json({ configured: false, missing: local ? [...new Set(missing)] : [] });
  }
  const session = open(req, SESSION);
  return json({
    configured: true,
    connected: !!session,
    publishEnabled: publishingEnabled(),
    name: session?.name ?? null,
    avatar: session?.avatar ?? null,
    picture: session?.avatar ?? null,
    headline: session?.headline ?? null,
    id: session
      ? accountId(session.sub)
      : null,
  });
}

export function disconnect(req: Request) {
  if (problems().length) return json({ error: "LinkedIn is not set up." }, 503);
  if (req.headers.get("origin") !== redirectUri().origin)
    return json({ error: "Wrong origin." }, 403);
  const res = json({ connected: false });
  res.headers.append("Set-Cookie", cookie(SESSION, "", 0));
  return res;
}

/**
 * Publish one plain-text post to the connected member's personal profile.
 * The body is `{ text }` (or a single-item `{ parts: [text] }`). The same
 * checks the generic publish route applies are enforced here on the server:
 * origin, JSON, credentials, event tags, length and rate limits.
 */
export async function publish(req: Request) {
  if (problems().length) return json({ error: "LinkedIn is not set up." }, 503);
  if (!publishingEnabled())
    return json(
      { ok: false, error: "LinkedIn publishing is not enabled on this server." },
      503,
    );
  if (req.headers.get("origin") !== redirectUri().origin)
    return json({ ok: false, error: "Wrong origin." }, 403);
  if (!/^application\/json\b/i.test(req.headers.get("content-type") || ""))
    return json({ ok: false, error: "Send the publish request as JSON." }, 415);

  const browser = ensureSession(req);
  if (!browser)
    return json(
      { ok: false, error: "Publishing is not configured correctly." },
      503,
    );
  const cookies: string[] = browser.cookie ? [browser.cookie] : [];

  const limited = rateLimit(
    browser.id,
    "publish:linkedin",
    LIMITS.publish.limit,
    LIMITS.publish.windowMs,
  );
  if (!limited.ok)
    return json(
      { ok: false, error: "Too many publish attempts. Wait a few minutes and try again." },
      429,
      cookies,
    );

  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_PUBLISH_BODY)
    return json({ ok: false, error: "Publish request too large." }, 413, cookies);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400, cookies);
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return json({ ok: false, error: "Invalid publish request." }, 400, cookies);
  if (JSON.stringify(body).length > MAX_PUBLISH_BODY)
    return json({ ok: false, error: "Publish request too large." }, 413, cookies);

  const record = body as Record<string, unknown>;
  let text: unknown = record.text;
  if (
    text === undefined &&
    Array.isArray(record.parts) &&
    record.parts.length === 1
  )
    text = record.parts[0];
  if (typeof text !== "string") {
    const invalidParts = validatePublishParts("linkedin", record.parts, true);
    return json(
      {
        ok: false,
        error: invalidParts.ok ? "Add text before publishing." : invalidParts.error,
      },
      invalidParts.ok ? 400 : invalidParts.status,
      cookies,
    );
  }

  const validation = validatePublishParts("linkedin", [text], true);
  if (!validation.ok)
    return json(
      { ok: false, error: validation.error },
      validation.status,
      cookies,
    );

  const session = open(req, SESSION);
  if (!session) {
    return json(
      {
        ok: false,
        error: "Connect LinkedIn again before publishing.",
        reconnect: true,
        posted: [],
      },
      401,
      cookies,
    );
  }
  if (
    typeof session.token !== "string" ||
    !session.token ||
    typeof session.sub !== "string" ||
    !session.sub
  ) {
    return json(
      {
        ok: false,
        error: "Connect LinkedIn again before publishing.",
        reconnect: true,
        posted: [],
      },
      401,
      [...cookies, cookie(SESSION, "", 0)],
    );
  }

  if (record.confirm !== true || record.account !== accountId(session.sub)) {
    return json(
      { ok: false, error: "Refresh the LinkedIn account and confirm the post again.", posted: [] },
      409,
      cookies,
    );
  }

  const cfg = getConfig("linkedin");
  if (!cfg)
    return json({ ok: false, error: "LinkedIn is not set up." }, 503, cookies);
  const name =
    typeof session.name === "string" && session.name
      ? session.name
      : "LinkedIn member";
  const headline =
    typeof session.headline === "string" ? session.headline : undefined;
  const account = { id: session.sub, name, handle: "", headline };

  const lockKey = browser.id + ":linkedin";
  if (!acquirePublishLock(lockKey))
    return json(
      { ok: false, error: "A publish is already in progress. Wait for it to finish." },
      409,
      cookies,
    );

  try {
    const outcome = await linkedinAdapter.publish(
      cfg,
      { accessToken: session.token, expiresAt: session.exp },
      { parts: [text], posted: [], account },
    );
    if (outcome.ok)
      return json(
        {
          ok: true,
          platform: "linkedin",
          account,
          posted: outcome.posted,
          urls: outcome.posted.map((part) => part.url),
        },
        200,
        cookies,
      );

    const payload: Record<string, unknown> = {
      ok: false,
      error: outcome.error || "LinkedIn did not accept the post.",
      reconnect: !!outcome.reconnect,
      posted: outcome.posted,
    };
    if (outcome.unclearAt !== undefined) payload.unclear = true;
    return json(
      payload,
      outcome.reconnect ? 401 : 502,
      outcome.reconnect
        ? [...cookies, cookie(SESSION, "", 0)]
        : cookies,
    );
  } catch {
    // An unexpected failure may have happened after a provider call. Never
    // invite an automatic retry from an unknown state.
    return json(
      {
        ok: false,
        error:
          "Publishing stopped unexpectedly. Check LinkedIn before trying again.",
        unclear: true,
        posted: [],
      },
      502,
      cookies,
    );
  } finally {
    releasePublishLock(lockKey);
  }
}
