import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SocialPlatform } from "./types.ts";
import { tokenKey } from "./vault.ts";

export const SESSION_COOKIE = "ping_sid";

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.get("cookie") || "";
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const at = trimmed.indexOf("=");
    if (at < 1) continue;
    const name = trimmed.slice(0, at).trim();
    const value = trimmed.slice(at + 1).trim();
    if (!(name in out)) out[name] = value;
  }
  return out;
}

export function requestOrigin(req: Request) {
  let url: URL | null = null;
  try {
    url = new URL(req.url);
  } catch {
    url = null;
  }
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0].trim() ||
    req.headers.get("host")?.trim() ||
    url?.host ||
    "";
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
    url?.protocol.replace(":", "") ||
    "https";
  return proto + "://" + host;
}

export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return origin === requestOrigin(req);
  } catch {
    return false;
  }
}

export type CookieOptions = {
  maxAge: number;
  path?: string;
};

/** All studio cookies are httpOnly, Secure and SameSite=Lax. */
export function serializeCookie(
  name: string,
  value: string,
  options: CookieOptions,
) {
  return (
    name +
    "=" +
    value +
    "; Path=" +
    (options.path || "/") +
    "; Max-Age=" +
    Math.max(0, Math.floor(options.maxAge)) +
    "; HttpOnly; Secure; SameSite=Lax" +
    (options.maxAge <= 0 ? "; Expires=Thu, 01 Jan 1970 00:00:00 GMT" : "")
  );
}

export function sessionCookieName(platform: SocialPlatform) {
  return "ping_" + platform;
}
export function stateCookieName(platform: SocialPlatform) {
  return "ping_oauth_" + platform;
}
export function stateCookiePath(platform: SocialPlatform) {
  return "/api/auth/" + platform;
}

export const SESSION_MAX_AGE = 60 * 24 * 60 * 60;
export const STATE_MAX_AGE = 10 * 60;
export const SID_MAX_AGE = 30 * 24 * 60 * 60;

export function json(
  body: unknown,
  options: { status?: number; cookies?: string[] } = {},
) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  for (const cookie of options.cookies || [])
    headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), {
    status: options.status ?? 200,
    headers,
  });
}

export function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "no-store",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}

function sidSignature(id: string, key: Buffer) {
  return createHmac("sha256", key)
    .update("ping-sid:" + id)
    .digest("base64url");
}

function validSid(value: string | undefined, key: Buffer) {
  if (!value) return false;
  const at = value.indexOf(".");
  if (at < 16) return false;
  const id = value.slice(0, at);
  const sig = value.slice(at + 1);
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return false;
  const expected = sidSignature(id, key);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * A signed, random browser-session id used only for rate limiting and the
 * in-flight publish lock. It contains no account data.
 */
export function ensureSession(req: Request): {
  id: string;
  cookie?: string;
} | null {
  const key = tokenKey();
  if (!key) return null;
  const existing = parseCookies(req)[SESSION_COOKIE];
  if (validSid(existing, key))
    return { id: existing!.slice(0, existing!.indexOf(".")) };
  const id = randomBytes(18).toString("base64url");
  const value = id + "." + sidSignature(id, key);
  return {
    id,
    cookie: serializeCookie(SESSION_COOKIE, value, { maxAge: SID_MAX_AGE }),
  };
}

export function timingSafeEqualText(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Encode query parameters with %20 for spaces (OAuth providers expect it). */
export function encodeQuery(params: Record<string, string>) {
  return Object.entries(params)
    .map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v))
    .join("&");
}
