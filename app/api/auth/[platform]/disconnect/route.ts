import { isSocialPlatform } from "../../../../../lib/social/config.ts";
import {
  ensureSession,
  json,
  sameOrigin,
} from "../../../../../lib/social/http.ts";
import { LIMITS, rateLimit } from "../../../../../lib/social/limit.ts";
import { clearSessionCookie } from "../../../../../lib/social/session.ts";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ platform: string }> },
) {
  const { platform } = await ctx.params;
  if (!isSocialPlatform(platform))
    return json({ error: "Unknown platform." }, { status: 404 });
  if (!sameOrigin(req))
    return json({ error: "Cross-origin request blocked." }, { status: 403 });

  const cookies: string[] = [];
  const browser = ensureSession(req);
  if (browser) {
    if (browser.cookie) cookies.push(browser.cookie);
    const limited = rateLimit(
      browser.id,
      "disconnect:" + platform,
      LIMITS.disconnect.limit,
      LIMITS.disconnect.windowMs,
    );
    if (!limited.ok)
      return json(
        { error: "Too many disconnect attempts. Wait a few minutes." },
        { status: 429, cookies },
      );
  }
  cookies.push(clearSessionCookie(platform));
  return json({ ok: true, platform }, { cookies });
}
