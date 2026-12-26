import { secret } from "./ping.ts";
export function configured() {
  return !!process.env.SARVAM_API_KEY?.trim();
}
let calls: number[] = [];
export function gate(req: Request) {
  // Next may normalize 127.0.0.1 to localhost in req.url.
  const host = req.headers.get("host") ?? "";
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
    process.env.VERCEL ||
    req.headers.get("origin") !== "http://" + host
  )
    return error("Paid requests are limited to the local studio.", 403);
  if (!configured())
    return error(
      "Set SARVAM_API_KEY in .env.local and restart the server.",
      503,
    );
  calls = calls.filter((t) => Date.now() - t < 60000);
  if (calls.length >= 12)
    return error("Too many requests. Wait a minute and retry.", 429);
  calls.push(Date.now());
}
export const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
export async function sarvam(
  path: string,
  body: FormData | string,
  read: (data: any) => unknown,
) {
  try {
    const headers = new Headers({
      "api-subscription-key": process.env.SARVAM_API_KEY!.trim(),
    });
    if (typeof body === "string")
      headers.set("Content-Type", "application/json");
    const res = await fetch("https://api.sarvam.ai/" + path, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(40000),
      redirect: "error",
    });
    if (!res.ok)
      return error(
        res.status === 401 || res.status === 403
          ? "Check your Sarvam key and model access."
          : res.status === 429
            ? "Sarvam rate limit reached. Try later."
            : "Sarvam rejected the request (" +
              res.status +
              "). Check model access and credits.",
        502,
      );
    const text = read(await res.json());
    if (path === "text-to-speech") {
      // Arbitrary base64 can contain strings that resemble credential prefixes.
      const header =
        typeof text === "string"
          ? Buffer.from(text.slice(0, 16), "base64")
          : null;
      if (
        header?.toString("ascii", 0, 4) !== "RIFF" ||
        header.toString("ascii", 8, 12) !== "WAVE"
      )
        return error("Invalid WAV response from Bulbul.", 422);
      return Response.json({ text });
    }
    if (typeof text !== "string" || !text.trim() || secret(text))
      return error(
        "No usable text returned. Try again or type your note.",
        422,
      );
    return Response.json({ text: text.trim() });
  } catch {
    return error(
      "Sarvam did not respond. Check your connection and try again.",
      502,
    );
  }
}
