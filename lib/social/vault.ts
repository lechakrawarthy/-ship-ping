import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { SocialPlatform } from "./types.ts";

export const MAX_COOKIE_BYTES = 4096;
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * SOCIAL_TOKEN_KEY must decode to exactly 32 bytes: 64 hex characters, or
 * base64 / base64url for 32 random bytes (e.g. `openssl rand -base64 32`).
 */
export function tokenKey(): Buffer | null {
  const raw = process.env.SOCIAL_TOKEN_KEY?.trim();
  if (!raw) return null;
  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) key = Buffer.from(raw, "hex");
  else {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    key = Buffer.from(normalized, "base64");
  }
  return key.length === 32 ? key : null;
}

export function encryptJson(
  value: unknown,
  aad: string,
  key: Buffer | null = tokenKey(),
): string {
  if (!key) throw new Error("SOCIAL_TOKEN_KEY_MISSING");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64url");
}

export function decryptJson<T>(
  payload: string | null | undefined,
  aad: string,
  key: Buffer | null = tokenKey(),
): T | null {
  if (!payload || !key) return null;
  try {
    const raw = Buffer.from(payload, "base64url");
    if (raw.length <= IV_BYTES + TAG_BYTES) return null;
    const iv = raw.subarray(0, IV_BYTES);
    const tag = raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const ciphertext = raw.subarray(IV_BYTES + TAG_BYTES);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return JSON.parse(plain.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function socialAad(platform: SocialPlatform) {
  return "ping-social:v1:" + platform;
}
export function oauthAad(platform: SocialPlatform) {
  return "ping-oauth:v1:" + platform;
}
export function resumeAad(platform: SocialPlatform) {
  return "ping-resume:v1:" + platform;
}

/** Size of a Set-Cookie name=value pair in bytes, excluding attributes. */
export function cookieSize(name: string, value: string) {
  return Buffer.byteLength(name + "=" + value, "utf8");
}

export function assertCookieSize(name: string, value: string) {
  if (cookieSize(name, value) > MAX_COOKIE_BYTES)
    throw new Error("COOKIE_TOO_LARGE");
  return value;
}
