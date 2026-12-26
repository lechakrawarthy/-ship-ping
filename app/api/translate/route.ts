import { gate, error, sarvam } from "../../../lib/sarvam.ts";
import { languages, translateBody } from "../../../lib/translation.ts";
import { secret } from "../../../lib/ping.ts";
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  if (Number(req.headers.get("content-length") || Infinity) > 6000)
    return error("Passage too long.");
  const { input, target } = (await req.json().catch(() => null)) ?? {};
  if (
    typeof input !== "string" ||
    !input.trim() ||
    input.length > 1000 ||
    secret(input) ||
    typeof target !== "string" ||
    !Object.hasOwn(languages, target)
  )
    return error("Check the passage and language.");
  return sarvam(
    "translate",
    translateBody(input, target),
    (d) => d.translated_text,
  );
}
