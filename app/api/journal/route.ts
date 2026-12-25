import { repository } from "../../../lib/ping";
import { parseJournal } from "../../../lib/radar";
export async function GET(req: Request) {
  const repo = repository(new URL(req.url).searchParams.get("repo") || "");
  if (!repo) return new Response(null, { status: 400 });
  try {
    const r = await fetch(
      "https://raw.githubusercontent.com/" + repo + "/HEAD/ship-ping.json",
      { signal: AbortSignal.timeout(7000), next: { revalidate: 60 } },
    );
    if (!r.ok || !r.body) throw Error();
    const reader = r.body.getReader();
    let size = 0,
      json = "";
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 256000) {
        await reader.cancel();
        throw Error();
      }
      json += decoder.decode(value, { stream: true });
    }
    return Response.json(parseJournal(JSON.parse(json + decoder.decode())));
  } catch {
    return new Response(null, { status: 404 });
  }
}
