import { publish as publishLinkedIn } from "../../../../lib/linkedin.ts";
import { POST as legacyPublish } from "../[platform]/route.ts";

export const dynamic = "force-dynamic";

/**
 * LinkedIn uses its own encrypted `li_session` cookie and handler. Keep the
 * old generic publish flow working for a legacy `ping_linkedin` session.
 */
export async function POST(req: Request) {
  const cookie = req.headers.get("cookie") || "";
  const hasNewSession = /(?:^|;\s*)li_session=/.test(cookie);
  const hasOldSession = /(?:^|;\s*)ping_linkedin=/.test(cookie);
  if (hasNewSession || !hasOldSession) return publishLinkedIn(req);
  return legacyPublish(req, {
    params: Promise.resolve({ platform: "linkedin" }),
  });
}
