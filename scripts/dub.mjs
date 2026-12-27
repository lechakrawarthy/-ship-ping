// Run with node --env-file=.env.local scripts/dub.mjs file.mp4 te-IN
import { readFile, writeFile } from "node:fs/promises";
const [, , input, target = "te-IN", resume] = process.argv;
const key = process.env.SARVAM_API_KEY;
if (!key || !input || !input.endsWith(".mp4") || !/^\w\w-IN$/.test(target))
  throw Error("Provide a key, English MP4 and target language.");
const bytes = await readFile(input);
async function request(path, method = "GET", body) {
  const response = await fetch("https://api.sarvam.ai/dubbing/jobs" + path, {
    method,
    headers: {
      "api-subscription-key": key,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error("Dubbing request failed " + response.status);
  const json = await response.json();
  return json.data ?? json;
}
async function media(link, upload = false) {
  const url = new URL(link);
  if (url.protocol !== "https:" || url.username || url.password || !url.search)
    throw Error("Unexpected media host");
  const r = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(120000),
    ...(upload
      ? {
          method: "PUT",
          body: bytes,
          headers: {
            "Content-Type": "video/mp4",
            "x-ms-blob-type": "BlockBlob",
          },
        }
      : {}),
  });
  if (!r.ok) throw Error("Media transfer failed " + r.status);
  return r;
}
const job = resume
  ? { job_id: resume }
  : await request("", "POST", {
      src_lang: "en-IN",
      target_langs: [target],
      voice_cloning: false,
      voice_id: "ishita",
      num_speakers: 1,
      export_options: ["video"],
      job_name: "Shipping walkthrough",
    });
if (!/^[\w-]+$/.test(job.job_id)) throw Error("Missing job identifier");
const id = "/" + job.job_id;
console.log("Job", job.job_id);
if (!resume) {
  await media(job.upload_url, true);
  await request(id + "/start", "POST");
}
for (let i = 0; i < 60; i++) {
  const state = await request(id + "/live-status");
  if (/fail|cancel/i.test(state.status)) throw Error("Dubbing failed");
  if (state.status === "completed") {
    const { exports } = await request(id + "/export-status");
    const ready = exports.find(
      (e) =>
        e.target_language === target &&
        e.export_type === "video" &&
        e.status === "completed" &&
        !e.is_stale,
    );
    if (ready) {
      const result = await media(ready.download_url);
      const video = Buffer.from(await result.arrayBuffer());
      if (video.toString("ascii", 4, 8) !== "ftyp") throw Error("Invalid MP4");
      await writeFile(input.slice(0, -4) + "-" + target + ".mp4", video, {
        flag: "wx",
      });
      process.exitCode = 0;
      break;
    }
  }
  if (i === 59)
    throw Error("Export pending. Resume using job ID as final argument.");
  await new Promise((r) => setTimeout(r, 5000));
}
