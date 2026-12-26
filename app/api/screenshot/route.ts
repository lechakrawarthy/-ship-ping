import { gate, error } from "../../../lib/sarvam.ts";
import { extractScreenshot } from "../../../lib/document.ts";
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  if (Number(req.headers.get("content-length") || Infinity) > 4000000)
    return error("Use a screenshot under 4 MB.");
  try {
    const text = await extractScreenshot(
      await req.blob(),
      async (path, body) => {
        const r = await fetch("https://api.sarvam.ai/" + path, {
          method: body ? "POST" : "GET",
          headers: {
            "api-subscription-key": process.env.SARVAM_API_KEY!.trim(),
          },
          body,
          redirect: "error",
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) throw Error();
        return r.json();
      },
    );
    return Response.json(
      { text },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return error(
      "Document AI couldn't read the image. Check access or use a smaller crop.",
    );
  }
}
