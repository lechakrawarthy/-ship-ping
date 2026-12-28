import { createHash, randomBytes } from "node:crypto";
import {
  getConfig,
  isSocialPlatform,
  resolveRedirectUri,
} from "../../../../../lib/social/config.ts";
import {
  ensureSession,
  json,
  redirect,
  requestOrigin,
  serializeCookie,
  stateCookieName,
  stateCookiePath,
  STATE_MAX_AGE,
} from "../../../../../lib/social/http.ts";
import { adapters } from "../../../../../lib/social/index.ts";
import { LIMITS, rateLimit } from "../../../../../lib/social/limit.ts";
import type { OAuthState } from "../../../../../lib/social/types.ts";
import { encryptJson, oauthAad } from "../../../../../lib/social/vault.ts";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ platform: string }> },
) {
  const { platform } = await ctx.params;
  if (!isSocialPlatform(platform))
    return json({ error: "Unknown platform." }, { status: 404 });
  const studioError = (reason: string, cookies: string[] = []) =>
    redirect(
      "/studio?social=error&platform=" + platform + "&reason=" + reason,
      cookies,
    );
  const cfg = getConfig(platform);
  if (!cfg) return studioError("config");

  const browser = ensureSession(req);
  if (!browser) return studioError("config");
  const cookies: string[] = browser.cookie ? [browser.cookie] : [];

  const limited = rateLimit(
    browser.id,
    "auth:start:" + platform,
    LIMITS.authStart.limit,
    LIMITS.authStart.windowMs,
  );
  if (!limited.ok) return studioError("rate_limited", cookies);

  const adapter = adapters[platform];
  const state = randomBytes(24).toString("base64url");
  let verifier: string | undefined;
  let codeChallenge: string | undefined;
  if (platform === "x") {
    // OAuth 2.0 PKCE (S256), per X's authorization code flow docs.
    verifier = randomBytes(48).toString("base64url");
    codeChallenge = createHash("sha256").update(verifier).digest("base64url");
  }
  const payload: OAuthState = {
    v: 1,
    state,
    verifier,
    createdAt: Date.now(),
  };
  const sealedState = encryptJson(payload, oauthAad(platform));
  cookies.push(
    serializeCookie(stateCookieName(platform), sealedState, {
      maxAge: STATE_MAX_AGE,
      path: stateCookiePath(platform),
    }),
  );

  const redirectUri = resolveRedirectUri(platform, cfg, requestOrigin(req));
  const url = adapter.authUrl(cfg, { state, codeChallenge, redirectUri });
  return redirect(url, cookies);
}
