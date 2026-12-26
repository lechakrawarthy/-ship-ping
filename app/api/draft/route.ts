import { draftBody } from "../../../lib/requests.ts";
import { error, gate, sarvam } from "../../../lib/sarvam.ts";
import { secret } from "../../../lib/ping.ts";
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  if (Number(req.headers.get("content-length") || Infinity) > 24000)
    return error("Draft request too large.", 413);
  const data = await req.json().catch(() => null);
  const { note, subjects } = data ?? {};
  if (
    typeof note !== "string" ||
    !note.trim() ||
    note.length > 3000 ||
    !Array.isArray(subjects) ||
    subjects.length > 10 ||
    subjects.some((t) => typeof t !== "string" || t.length > 600) ||
    secret(JSON.stringify({ note, subjects }))
  )
    return error("Check the note and remove sensitive content.");
  return sarvam("v2/chat/completions", draftBody(note, subjects), (d) =>
    d.choices?.[0]?.finish_reason === "length"
      ? null
      : d.choices?.[0]?.message?.content,
  );
}
