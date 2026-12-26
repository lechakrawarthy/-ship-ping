// Read an existing, consented interview. This never initiates calls.
import { answers } from "../lib/interview.ts";
import { secret } from "../lib/ping.ts";
const key = process.env.SARVAM_VOICE_API_KEY;
const ids = process.argv.slice(2);
if (!key || ids.length !== 4 || ids.some((id) => !/^[-\w]+$/.test(id)))
  throw Error(
    "Set SARVAM_VOICE_API_KEY and pass org, workspace, app and interaction IDs.",
  );
const [org, workspace, app, interaction] = ids;
const response = await fetch(
  `https://apps.sarvam.ai/api/scheduling/analytics/v1/${org}/${workspace}/${app}/transcripts/${interaction}`,
  {
    headers: { "X-API-Key": key },
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  },
);
if (!response.ok)
  throw Error("Transcript request failed (" + response.status + ")");
const content = answers(await response.json());
if (secret(content))
  throw Error("Inspect transcript for possible credentials.");
console.log(JSON.stringify({ messages: [{ role: "user", content }] }));
