import { linkedinAdapter } from "./linkedin.ts";
import type { Adapter, SocialPlatform } from "./types.ts";
import { threadsAdapter } from "./threads.ts";
import { xAdapter } from "./x.ts";

export const adapters: Record<SocialPlatform, Adapter> = {
  x: xAdapter,
  linkedin: linkedinAdapter,
  threads: threadsAdapter,
};

export const platformLabels: Record<SocialPlatform, string> = {
  x: "x.com",
  linkedin: "LinkedIn",
  threads: "Threads",
};
