import { dictateBody, draftBody, speechBody } from "../../lib/requests";
import { reviewBody, readReview, type ReviewInput } from "../../lib/review";
import { extractScreenshot } from "../../lib/document";
import { translateBody } from "../../lib/translation";
import { secret } from "../../lib/ping";
import { audioRequest } from "../../lib/replay";
// A visitor-supplied key never travels through our server.
async function direct(key: string, path: string, body?: string | FormData) {
  const headers = new Headers({ "api-subscription-key": key });
  if (typeof body === "string") headers.set("Content-Type", "application/json");
  const response = await fetch("https://api.sarvam.ai/" + path, {
    method: body ? "POST" : "GET",
    body,
    headers,
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(40000),
  });
  if (response.status === 401 || response.status === 403)
    throw Error(
      "Sarvam rejected the key (" +
        response.status +
        "). Disconnect and reconnect with a valid key. Your draft is unchanged.",
    );
  if (response.status === 429)
    throw Error(
      "Sarvam rate limit (429). Wait a minute and retry. Your draft is unchanged.",
    );
  if (response.status >= 500)
    throw Error(
      "Sarvam is temporarily unavailable. Retry shortly. Your draft is unchanged.",
    );
  if (!response.ok)
    throw Error(
      "Sarvam request failed (" +
        response.status +
        "). Check your key and available credits.",
    );
  return response.json();
}
async function local(path: string, body: Blob | string) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    body,
    headers:
      typeof body === "string" ? { "Content-Type": "application/json" } : {},
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Request failed.");
  return data.text;
}
function checked(value: unknown) {
  if (typeof value !== "string" || !value.trim() || secret(value))
    throw Error("No usable text returned. Your original is unchanged.");
  return value.trim();
}
export function provider(key: string) {
  return {
    async screenshot(file: File): Promise<string> {
      return key
        ? extractScreenshot(file, (path, body) => direct(key, path, body))
        : local("screenshot", file);
    },
    async check(input: ReviewInput, rewrite: boolean): Promise<string> {
      const body = reviewBody(input, rewrite);
      if (!key) return local("review", JSON.stringify({ ...input, rewrite }));
      return readReview(
        await direct(
          key,
          rewrite ? "v2/chat/completions" : "v2/systemone",
          body,
        ),
        input.draft,
        rewrite,
      );
    },
    async narrate(text: string): Promise<string> {
      if (!key) return local("narrate", JSON.stringify({ text }));
      const result = await direct(key, "text-to-speech", audioRequest(text));
      return result.audios?.[0];
    },
    async transcribe(part: Blob, dictate = false) {
      if (dictate)
        return checked(
          key
            ? (await direct(key, "v2/dictate", dictateBody(part))).text
            : await local("transcribe?mode=dictate", part),
        );
      return checked(
        key
          ? (await direct(key, "speech-to-text", speechBody(part))).transcript
          : await local("transcribe", part),
      );
    },
    async generate(note: string, subjects: string[]) {
      if (!key)
        return checked(
          await local("draft", JSON.stringify({ note, subjects })),
        );
      const result = await direct(
        key,
        "v2/chat/completions",
        draftBody(note, subjects),
      );
      const choice = result.choices?.[0];
      return checked(
        choice?.finish_reason === "length" ? null : choice?.message?.content,
      );
    },
    async translate(input: string, target: string) {
      return checked(
        key
          ? (await direct(key, "translate", translateBody(input, target)))
              .translated_text
          : await local("translate", JSON.stringify({ input, target })),
      );
    },
  };
}
