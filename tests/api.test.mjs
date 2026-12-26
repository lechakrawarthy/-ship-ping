import { test } from "node:test";
import assert from "node:assert/strict";
import { POST as transcribe } from "../app/api/transcribe/route.ts";
import { POST as draft } from "../app/api/draft/route.ts";
import { clips } from "../lib/audio.ts";
const host = "127.0.0.1:3123";
function request(body, origin = "http://" + host) {
  return new Request("http://localhost:3123/", {
    method: "POST",
    body,
    headers: {
      host,
      origin,
      "content-length": String(body.size ?? body.length),
    },
  });
}
test("split long recordings without dropping samples", async () => {
  for (const duration of [1, 30, 31, 59, 60]) {
    const parts = clips(new Float32Array(duration * 16000));
    assert.equal(
      parts.reduce((total, p) => total + p.size - 44, 0),
      duration * 32000,
    );
    assert.ok(parts.every((p) => p.size <= 960044));
  }
});
test("local API boundaries and Saaras to 105B contract", async (t) => {
  delete process.env.SARVAM_API_KEY;
  delete process.env.VERCEL;
  assert.equal((await draft(request(""))).status, 503);
  process.env.SARVAM_API_KEY = "fake";
  assert.equal(
    (await draft(request("", "http://outside.example"))).status,
    403,
  );
  const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.headers.get("api-subscription-key"), "fake");
    if (url === "https://api.sarvam.ai/speech-to-text") {
      assert.equal(init.body.get("model"), "saaras:v4");
      assert.equal(init.body.get("file").type, "audio/wav");
      return Response.json({ transcript: "Fixed login" });
    }
    assert.equal(url, "https://api.sarvam.ai/v2/chat/completions");
    const body = JSON.parse(init.body);
    assert.equal(body.model, "sarvam-105b-conversations");
    assert.deepEqual(JSON.parse(body.messages[1].content).commitTitles, [
      "Fix callback",
    ]);
    assert.match(body.messages[1].content, /Fixed login/);
    return Response.json({
      choices: [{ message: { content: "Login works again." } }],
    });
  });
  const audio = clips(new Float32Array(16000).fill(0.1))[0];
  const { text } = await (await transcribe(request(audio))).json();
  assert.equal(text, "Fixed login");
  const response = await draft(
    request(JSON.stringify({ note: text, subjects: ["Fix callback"] })),
  );
  assert.deepEqual(await response.json(), { text: "Login works again." });
  assert.equal(mock.mock.calls.length, 2);
  mock.mock.mockImplementationOnce(async () =>
    Response.json({
      choices: [
        { finish_reason: "length", message: { content: "A partial sentence" } },
      ],
    }),
  );
  const truncated = await draft(
    request(JSON.stringify({ note: text, subjects: [] })),
  );
  assert.equal(truncated.status, 422);
  assert.equal((await truncated.json()).text, undefined);
});
