import {
  getConfig,
  isSocialPlatform,
  resolveRedirectUri,
} from "../../../../../lib/social/config.ts";
import {
  parseCookies,
  redirect,
  requestOrigin,
  serializeCookie,
  stateCookieName,
  stateCookiePath,
  STATE_MAX_AGE,
  timingSafeEqualText,
} from "../../../../../lib/social/http.ts";
import { adapters } from "../../../../../lib/social/index.ts";
import { makeSessionCookie } from "../../../../../lib/social/session.ts";
import type {
  OAuthState,
  StoredSession,
} from "../../../../../lib/social/types.ts";
import { decryptJson, oauthAad } from "../../../../../lib/social/vault.ts";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ platform: string }> },
) {
  const { platform } = await ctx.params;
  if (!isSocialPlatform(platform))
    return redirect("/studio?social=error&reason=config");

  const clearState = serializeCookie(stateCookieName(platform), "", {
    maxAge: 0,
    path: stateCookiePath(platform),
  });
  const fail = (reason: string) =>
    redirect(
      "/studio?social=error&platform=" + platform + "&reason=" + reason,
      [clearState],
    );

  const cfg = getConfig(platform);
  if (!cfg) return fail("config");

  const url = new URL(req.url);
  if (url.searchParams.get("error")) return fail("denied");
  const stateParam = url.searchParams.get("state") || "";
  const code = url.searchParams.get("code") || "";

  const rawState = parseCookies(req)[stateCookieName(platform)];
  const saved = decryptJson<OAuthState>(rawState, oauthAad(platform));
  if (
    !saved ||
    saved.v !== 1 ||
    typeof saved.state !== "string" ||
    !stateParam ||
    !timingSafeEqualText(saved.state, stateParam) ||
    typeof saved.createdAt !== "number" ||
    Date.now() - saved.createdAt > STATE_MAX_AGE * 1000 + 5000
  )
    return fail("state");
  if (!code || code.length > 4096) return fail("code");
  if (platform === "x" && typeof saved.verifier !== "string")
    return fail("state");

  const adapter = adapters[platform];
  const redirectUri = resolveRedirectUri(platform, cfg, requestOrigin(req));
  let tokens;
  try {
    tokens = await adapter.exchange(cfg, {
      code,
      verifier: saved.verifier,
      redirectUri,
    });
  } catch {
    // Never put provider details or tokens in the redirect URL.
    return fail("exchange");
  }

  let account;
  try {
    account = await adapter.profile(cfg, tokens);
  } catch {
    return fail("profile");
  }

  const session: StoredSession = {
    v: 1,
    ...tokens,
    account,
    connectedAt: Date.now(),
  };
  let cookie: string;
  try {
    cookie = makeSessionCookie(platform, session);
  } catch {
    return fail("cookie_size");
  }
  return redirect("/studio?social=connected&platform=" + platform, [
    clearState,
    cookie,
  ]);
}
