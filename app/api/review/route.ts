import { gate, error, sarvam } from "../../../lib/sarvam.ts";
import { reviewBody, readReview } from "../../../lib/review.ts";
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  if (Number(req.headers.get("content-length") || Infinity) > 48000)
    return error("Draft too long.");
  try {
    const input = await req.json(),
      rewrite = input.rewrite === true;
    return sarvam(
      rewrite ? "v2/chat/completions" : "v2/systemone",
      reviewBody(input, rewrite),
      (d) => readReview(d, input.draft, rewrite),
    );
  } catch {
    return error("Check the source and draft length.");
  }
}
