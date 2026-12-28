import {
  parseCookies,
  serializeCookie,
  sessionCookieName,
  SESSION_MAX_AGE,
} from "./http.ts";
import type { StoredSession, SocialPlatform } from "./types.ts";
import {
  assertCookieSize,
  decryptJson,
  encryptJson,
  socialAad,
} from "./vault.ts";

export function readStoredSession(
  req: Request,
  platform: SocialPlatform,
): StoredSession | null {
  const raw = parseCookies(req)[sessionCookieName(platform)];
  const data = decryptJson<StoredSession>(raw, socialAad(platform));
  if (
    !data ||
    data.v !== 1 ||
    typeof data.accessToken !== "string" ||
    !data.accessToken ||
    !data.account ||
    typeof data.account.id !== "string" ||
    typeof data.account.name !== "string" ||
    typeof data.account.handle !== "string"
  )
    return null;
  return data;
}

/** Encrypts the token session into one cookie, rejecting values over 4096 bytes. */
export function makeSessionCookie(
  platform: SocialPlatform,
  session: StoredSession,
) {
  const name = sessionCookieName(platform);
  const value = encryptJson(session, socialAad(platform));
  assertCookieSize(name, value);
  return serializeCookie(name, value, {
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

export function clearSessionCookie(platform: SocialPlatform) {
  return serializeCookie(sessionCookieName(platform), "", {
    maxAge: 0,
    path: "/",
  });
}
