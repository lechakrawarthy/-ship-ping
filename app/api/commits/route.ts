import { repository, secret } from "../../../lib/ping";
export async function GET(request: Request) {
  const repo = repository(new URL(request.url).searchParams.get("repo") || "");
  if (!repo)
    return Response.json(
      { error: "Enter owner/repository or a public GitHub repository URL." },
      { status: 400 },
    );
  try {
    const res = await fetch(
      "https://api.github.com/repos/" + repo + "/commits?per_page=10",
      {
        headers: { "User-Agent": "ship-ping" },
        signal: AbortSignal.timeout(10000),
        next: { revalidate: 60 },
      },
    );
    if (res.status === 409) return Response.json([]);
    if (!res.ok) throw Error();
    const data = await res.json();
    return Response.json(
      data.map((c: { sha: string; commit: { message: string } }) => {
        const title = c.commit.message.split("\n")[0].slice(0, 160);
        return {
          sha: c.sha,
          title: secret(title) ? "Sensitive subject hidden" : title,
          url: "https://github.com/" + repo + "/commit/" + c.sha,
        };
      }),
    );
  } catch {
    return Response.json(
      {
        error:
          "Cannot read that public repository. Check the name or continue without commits.",
      },
      { status: 502 },
    );
  }
}
