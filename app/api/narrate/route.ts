import { gate, error, sarvam } from "../../../lib/sarvam.ts";
import { secret } from "../../../lib/ping.ts";
import { audioRequest } from "../../../lib/replay.ts";
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  if (Number(req.headers.get("content-length") || Infinity) > 6000)
    return error("Narration too long.");
  const { text } = (await req.json().catch(() => null)) ?? {};
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 1200 ||
    secret(text)
  )
    return error("Use 1–1,200 characters without credentials.");
  return sarvam("text-to-speech", audioRequest(text), (d) => d.audios?.[0]);
}
