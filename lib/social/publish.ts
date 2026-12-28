import { createHash } from "node:crypto";
import { checkTags, secret } from "../ping.ts";
import { MAX_PARTS, measure } from "../formats.ts";
import { decryptJson, encryptJson, resumeAad } from "./vault.ts";
import type { PostedPart, SocialPlatform } from "./types.ts";

export type Validation =
  { ok: true } | { ok: false; status: number; error: string };

export function validatePublishParts(
  platform: SocialPlatform,
  parts: unknown,
  requireTags: boolean,
): Validation {
  if (!Array.isArray(parts) || parts.length === 0)
    return { ok: false, status: 400, error: "Add text before publishing." };
  if (parts.length > MAX_PARTS)
    return {
      ok: false,
      status: 400,
      error: "A thread can have at most " + MAX_PARTS + " parts.",
    };
  if (parts.some((part) => typeof part !== "string"))
    return { ok: false, status: 400, error: "Each part must be text." };
  const texts = parts as string[];
  if (texts.some((part) => !part.trim()))
    return { ok: false, status: 400, error: "Every part needs some text." };
  if (texts.some((part) => part.length > 6000))
    return { ok: false, status: 400, error: "One part is too long." };
  if (platform === "linkedin" && texts.length !== 1)
    return {
      ok: false,
      status: 400,
      error: "LinkedIn posts are published as one post.",
    };

  for (let i = 0; i < texts.length; i++) {
    const part = texts[i];
    if (platform === "x") {
      const measured = measure("X", part);
      if (measured.length > measured.limit)
        return {
          ok: false,
          status: 400,
          error:
            "Part " +
            (i + 1) +
            " is " +
            measured.length +
            " weighted characters; x.com allows " +
            measured.limit +
            ".",
        };
      if (!measured.ok)
        return {
          ok: false,
          status: 400,
          error: "Part " + (i + 1) + " contains characters x.com rejects.",
        };
    } else if (platform === "threads") {
      const measured = measure("Threads", part);
      if (measured.length > measured.limit)
        return {
          ok: false,
          status: 400,
          error:
            "Part " +
            (i + 1) +
            " is " +
            measured.length +
            " characters; Threads allows " +
            measured.limit +
            ".",
        };
    } else {
      const measured = measure("LinkedIn", part);
      if (measured.length > measured.limit)
        return {
          ok: false,
          status: 400,
          error:
            "LinkedIn allows " +
            measured.limit +
            " characters; this post is " +
            measured.length +
            ".",
        };
    }
  }

  const joined = texts.join("\n");
  if (secret(joined))
    return {
      ok: false,
      status: 400,
      error: "Remove possible credentials before publishing.",
    };
  if (requireTags) {
    const missing = checkTags(joined);
    if (missing.length)
      return {
        ok: false,
        status: 400,
        error: "Include each event tag exactly once: " + missing.join(" "),
      };
  }
  return { ok: true };
}

export type ResumePayload = {
  v: 1;
  platform: SocialPlatform;
  hash: string;
  posted: PostedPart[];
  exp: number;
};

function partsHash(parts: string[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("base64url");
}

export const RESUME_TTL_MS = 60 * 60 * 1000;

export function makeResumeToken(
  platform: SocialPlatform,
  parts: string[],
  posted: PostedPart[],
) {
  const payload: ResumePayload = {
    v: 1,
    platform,
    hash: partsHash(parts),
    posted: posted.map((part) => ({
      index: part.index,
      id: part.id,
      url: part.url,
    })),
    exp: Date.now() + RESUME_TTL_MS,
  };
  return encryptJson(payload, resumeAad(platform));
}

export type ResumeCheck =
  | { ok: true; posted: PostedPart[] }
  | { ok: false; status: number; error: string };

export function readResumeToken(
  platform: SocialPlatform,
  parts: string[],
  token: unknown,
): ResumeCheck {
  const unusable =
    "The earlier attempt could not be resumed. Check the platform before publishing again.";
  if (typeof token !== "string" || !token || token.length > 4000)
    return { ok: false, status: 400, error: unusable };
  const data = decryptJson<ResumePayload>(token, resumeAad(platform));
  if (
    !data ||
    data.v !== 1 ||
    data.platform !== platform ||
    typeof data.hash !== "string" ||
    typeof data.exp !== "number" ||
    Date.now() > data.exp
  )
    return { ok: false, status: 400, error: unusable };
  if (data.hash !== partsHash(parts))
    return {
      ok: false,
      status: 409,
      error:
        "The text changed since the earlier attempt. Nothing was retried; check the platform before publishing again.",
    };
  if (!Array.isArray(data.posted) || data.posted.length === 0)
    return { ok: false, status: 400, error: unusable };
  if (data.posted.length >= parts.length)
    return {
      ok: false,
      status: 400,
      error: "All parts were already posted. Nothing left to resume.",
    };
  const posted: PostedPart[] = [];
  for (let i = 0; i < data.posted.length; i++) {
    const item = data.posted[i];
    if (
      !item ||
      item.index !== i ||
      typeof item.id !== "string" ||
      !/^[A-Za-z0-9:_-]{1,300}$/.test(item.id) ||
      typeof item.url !== "string" ||
      item.url.length > 600 ||
      !/^https?:\/\//.test(item.url)
    )
      return { ok: false, status: 400, error: unusable };
    posted.push({ index: item.index, id: item.id, url: item.url });
  }
  return { ok: true, posted };
}
