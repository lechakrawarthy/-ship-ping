import { gate, error, sarvam } from "../../../lib/sarvam.ts";
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  if (
    req.headers.get("content-type") !== "audio/wav" ||
    Number(req.headers.get("content-length") || Infinity) > 960044
  )
    return error("Expected a short WAV clip.");
  const buf = Buffer.from(await req.arrayBuffer());
  if (
    buf.length < 3244 ||
    buf.length > 960044 ||
    buf.toString("ascii", 0, 4) !== "RIFF" ||
    buf.toString("ascii", 8, 12) !== "WAVE" ||
    buf.readUInt32LE(24) !== 16000 ||
    buf.readUInt16LE(22) !== 1 ||
    buf.readUInt16LE(34) !== 16
  )
    return error("Invalid recording.");
  const form = new FormData();
  form.set(
    "file",
    new Blob([new Uint8Array(buf)], { type: "audio/wav" }),
    "note.wav",
  );
  form.set("model", "saaras:v4");
  form.set("mode", "codemix");
  return sarvam("speech-to-text", form, (d) => d.transcript);
}
