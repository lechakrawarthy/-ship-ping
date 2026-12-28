import { getConfig, isSocialPlatform } from "../../../../lib/social/config.ts";
import { ProviderError } from "../../../../lib/social/errors.ts";
import {
  ensureSession,
  json,
  sameOrigin,
} from "../../../../lib/social/http.ts";
import { adapters } from "../../../../lib/social/index.ts";
import {
  acquirePublishLock,
  LIMITS,
  rateLimit,
  releasePublishLock,
} from "../../../../lib/social/limit.ts";
import {
  makeResumeToken,
  readResumeToken,
  validatePublishParts,
} from "../../../../lib/social/publish.ts";
import {
  clearSessionCookie,
  makeSessionCookie,
  readStoredSession,
} from "../../../../lib/social/session.ts";
import type {
  Account,
  PostedPart,
  PublishOutcome,
  StoredSession,
} from "../../../../lib/social/types.ts";

export const dynamic = "force-dynamic";

const MAX_BODY = 64000;

export async function POST(
  req: Request,
  ctx: { params: Promise<{ platform: string }> },
) {
  const { platform } = await ctx.params;
  if (!isSocialPlatform(platform))
    return json({ error: "Unknown platform." }, { status: 404 });
  if (!sameOrigin(req))
    return json({ error: "Cross-origin request blocked." }, { status: 403 });
  if (!/^application\/json\b/i.test(req.headers.get("content-type") || ""))
    return json(
      { error: "Send the publish request as JSON." },
      { status: 415 },
    );

  const cfg = getConfig(platform);
  if (!cfg)
    return json(
      { error: "Direct publishing is not configured on this server." },
      { status: 503 },
    );
  const adapter = adapters[platform];
  const label = adapter.label;

  const browser = ensureSession(req);
  if (!browser)
    return json(
      { error: "Publishing is not configured correctly." },
      { status: 503 },
    );
  const cookies: string[] = browser.cookie ? [browser.cookie] : [];

  const limited = rateLimit(
    browser.id,
    "publish:" + platform,
    LIMITS.publish.limit,
    LIMITS.publish.windowMs,
  );
  if (!limited.ok)
    return json(
      { error: "Too many publish attempts. Wait a few minutes and try again." },
      { status: 429, cookies },
    );

  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY)
    return json(
      { error: "Publish request too large." },
      { status: 413, cookies },
    );

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, { status: 400, cookies });
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return json(
      { error: "Invalid publish request." },
      { status: 400, cookies },
    );
  if (JSON.stringify(body).length > MAX_BODY)
    return json(
      { error: "Publish request too large." },
      { status: 413, cookies },
    );

  const record = body as Record<string, unknown>;
  // Event tags are always required for publishing; there is no client bypass.
  const validation = validatePublishParts(platform, record.parts, true);
  if (!validation.ok)
    return json(
      { error: validation.error },
      { status: validation.status, cookies },
    );
  const parts = record.parts as string[];

  let posted: PostedPart[] = [];
  if (record.resumeToken !== undefined) {
    const checked = readResumeToken(platform, parts, record.resumeToken);
    if (!checked.ok)
      return json(
        { error: checked.error },
        { status: checked.status, cookies },
      );
    posted = checked.posted;
  }

  const stored = readStoredSession(req, platform);
  if (!stored)
    return json(
      {
        error: "Connect " + label + " again before publishing.",
        reconnect: true,
      },
      { status: 401, cookies },
    );

  if (platform === "threads" && (record.confirm !== true || record.account !== stored.account.id))
    return json(
      { error: "Refresh the Threads account and confirm the post again." },
      { status: 409, cookies },
    );

  const lockKey = browser.id + ":" + platform;
  if (!acquirePublishLock(lockKey))
    return json(
      { error: "A publish is already in progress. Wait for it to finish." },
      { status: 409, cookies },
    );

  try {
    let active: StoredSession = stored;
    // Refresh a token shortly before it expires. If the refresh is rejected,
    // nothing has been posted yet, so asking to reconnect is safe.
    if (stored.expiresAt && stored.expiresAt <= Date.now() + 60_000) {
      try {
        const refreshed = await adapter.refresh(cfg, stored);
        active = {
          ...stored,
          ...refreshed,
          v: 1,
          account: stored.account,
          connectedAt: stored.connectedAt,
          refreshedAt: Date.now(),
        };
      } catch (error) {
        const known = error instanceof ProviderError;
        if (known && error.reconnect) {
          cookies.push(clearSessionCookie(platform));
          return json(
            {
              ok: false,
              error: error.message,
              reconnect: true,
              posted: [],
            },
            { status: 401, cookies },
          );
        }
        return json(
          {
            ok: false,
            error: known
              ? error.message
              : "Could not refresh the " + label + " connection. Try again.",
            reconnect: false,
            posted: [],
          },
          { status: 502, cookies },
        );
      }
      try {
        cookies.push(makeSessionCookie(platform, active));
      } catch {
        return json(
          {
            error:
              "The refreshed " +
              label +
              " token was too large to store in a secure cookie. Reconnect and try again.",
          },
          { status: 500, cookies },
        );
      }
    }

    const outcome = await adapter.publish(cfg, active, {
      parts,
      posted,
      account: active.account,
    });
    return publishResponse(
      platform,
      label,
      active.account,
      parts,
      outcome,
      cookies,
    );
  } catch {
    // An unexpected failure may have happened after a provider call. Never
    // invite an automatic retry from an unknown state.
    return json(
      {
        ok: false,
        error:
          "Publishing stopped unexpectedly. Check " +
          label +
          " before trying again.",
        unclear: true,
        posted: [],
      },
      { status: 502, cookies },
    );
  } finally {
    releasePublishLock(lockKey);
  }
}

function publishResponse(
  platform: Parameters<typeof makeResumeToken>[0],
  label: string,
  account: Account,
  parts: string[],
  outcome: PublishOutcome,
  cookies: string[],
) {
  if (outcome.ok) {
    return json(
      {
        ok: true,
        platform,
        account,
        posted: outcome.posted,
        urls: outcome.posted.map((part) => part.url),
      },
      { cookies },
    );
  }

  const payload: Record<string, unknown> = {
    ok: false,
    error: outcome.error || label + " did not accept the post.",
    reconnect: !!outcome.reconnect,
    posted: outcome.posted,
  };
  if (outcome.unclearAt !== undefined) {
    // The platform may or may not have created this part. Report what is
    // known, but do not return a resume token: the user has to check the
    // account first, and nothing is retried automatically.
    payload.unclear = true;
    payload.unclearAt = outcome.unclearAt;
  } else if (
    outcome.posted.length > 0 &&
    outcome.posted.length < parts.length
  ) {
    payload.partial = true;
    payload.resumeToken = makeResumeToken(platform, parts, outcome.posted);
  }
  if (outcome.reconnect) cookies.push(clearSessionCookie(platform));
  return json(payload, {
    status: outcome.reconnect ? 401 : 502,
    cookies,
  });
}
