import { repository } from "../../../lib/ping";
import { summarize } from "../../../lib/evidence";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const repo = repository(params.get("repo") || "");
  const sha = params.get("sha") || "";
  if (!repo || !/^[a-f0-9]{40}$/.test(sha))
    return Response.json(
      { error: "Use a valid public commit." },
      { status: 400 },
    );
  try {
    const r = await fetch(
      "https://api.github.com/repos/" + repo + "/commits/" + sha,
      {
        headers: { "User-Agent": "ship-ping" },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!r.ok) throw Error();
    const data = await r.json();
    return Response.json({
      files: summarize(data.files),
      count: data.files.length,
    });
  } catch {
    return Response.json(
      {
        error: "No file details available. You can still use the commit title.",
      },
      { status: 502 },
    );
  }
}
