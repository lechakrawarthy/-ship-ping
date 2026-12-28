import type { ProviderConfig, SocialPlatform } from "./types.ts";
import { tokenKey } from "./vault.ts";

export const SOCIAL_PLATFORM_IDS: readonly SocialPlatform[] = [
  "x",
  "linkedin",
  "threads",
];

export function isSocialPlatform(value: unknown): value is SocialPlatform {
  return value === "x" || value === "linkedin" || value === "threads";
}

function env(name: string) {
  return process.env[name]?.trim() || "";
}

/**
 * Server-only configuration. `null` means the Connect button for this platform
 * is hidden entirely. SOCIAL_TOKEN_KEY is required for every platform because
 * tokens can only be stored in encrypted cookies.
 */
export function getConfig(platform: SocialPlatform): ProviderConfig | null {
  if (!tokenKey()) return null;
  if (platform === "x") {
    const clientId = env("X_CLIENT_ID");
    if (!clientId) return null;
    return {
      clientId,
      clientSecret: env("X_CLIENT_SECRET") || undefined,
      redirectUri: env("X_REDIRECT_URI") || undefined,
    };
  }
  if (platform === "linkedin") {
    const clientId = env("LINKEDIN_CLIENT_ID");
    const clientSecret = env("LINKEDIN_CLIENT_SECRET");
    if (!clientId || !clientSecret) return null;
    return {
      clientId,
      clientSecret,
      redirectUri: env("LINKEDIN_REDIRECT_URI") || undefined,
      version: env("LINKEDIN_VERSION") || "202611",
    };
  }
  const clientId = env("THREADS_APP_ID");
  const clientSecret = env("THREADS_APP_SECRET");
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: env("THREADS_REDIRECT_URI") || undefined,
    manageReplies: env("THREADS_MANAGE_REPLIES") === "true",
  };
}

export function resolveRedirectUri(
  platform: SocialPlatform,
  cfg: ProviderConfig,
  origin: string,
) {
  return cfg.redirectUri || origin + "/api/auth/" + platform + "/callback";
}
