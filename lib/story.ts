import { secret } from "./ping.ts";
export type Story = { before: string; after: string; url: string };
export const example: Story = {
  before: "I had to start over to switch from Hindi to Malayalam.",
  after:
    "Both translations now start from the original English draft. I can switch languages without reconnecting.",
  url: "https://github.com/lechakrawarthy/-ship-ping/commit/e95c446c52f40d7b694afd619ce2661f4724129b",
};
export function readStory(raw: string): Story | null {
  try {
    if (raw.length > 5500) return null;
    const { before, after, url } = JSON.parse(decodeURIComponent(raw));
    if (
      typeof url !== "string" ||
      !/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/commit\/[a-f0-9]{7,40}$/i.test(
        url,
      ) ||
      url.includes("/../") ||
      url.includes("/./")
    )
      return null;
    if (
      ![before, after].every(
        (s) =>
          typeof s === "string" &&
          s.trim() &&
          s.length <= 260 &&
          !secret(s) &&
          !/(?:[\w.+-]+@[\w.-]+\.[a-z]+|https?:|\d{9,})/i.test(s),
      )
    )
      return null;
    return { before, after, url };
  } catch {
    return null;
  }
}
