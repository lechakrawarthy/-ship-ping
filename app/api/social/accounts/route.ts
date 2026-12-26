import {
  getConfig,
  SOCIAL_PLATFORM_IDS,
} from "../../../../lib/social/config.ts";
import { ensureSession, json } from "../../../../lib/social/http.ts";
import { readStoredSession } from "../../../../lib/social/session.ts";
import type {
  AccountsResponse,
  SocialPlatform,
} from "../../../../lib/social/types.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const accounts = {} as AccountsResponse["accounts"];
  const cookies: string[] = [];
  const browser = ensureSession(req);
  if (browser?.cookie) cookies.push(browser.cookie);

  for (const platform of SOCIAL_PLATFORM_IDS) {
    const configured = !!getConfig(platform);
    let account = null;
    if (configured) {
      const session = readStoredSession(req, platform);
      if (session)
        account = {
          id: session.account.id,
          name: session.account.name,
          handle: session.account.handle,
          avatar: session.account.avatar,
          headline: session.account.headline,
          profileUrl: session.account.profileUrl,
        };
    }
    accounts[platform as SocialPlatform] = { configured, account };
  }
  const body: AccountsResponse = { accounts };
  return json(body, { cookies });
}
