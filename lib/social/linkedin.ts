import { publishChain } from "./chain.ts";
import { cleanProviderMessage, ProviderError } from "./errors.ts";
import { encodeQuery } from "./http.ts";
import type {
  Account,
  Adapter,
  AuthUrlInput,
  ExchangeInput,
  ProviderConfig,
  PublishInput,
  PublishOutcome,
  StoredSession,
  TokenSet,
} from "./types.ts";

const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const POSTS_URL = "https://api.linkedin.com/rest/posts";
const DEFAULT_VERSION = "202611";

export const scopes = ["openid", "profile", "w_member_social"] as const;

/**
 * LinkedIn "little" text treats these as markup. Escape every reserved
 * character so a post made only of plain text renders exactly as typed.
 * https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/little-text-format
 */
export function escapeLittle(text: string) {
  return text.replace(/[\\|{}@\[\]()<>#*_~]/g, "\\$&");
}

export function authUrl(
  cfg: ProviderConfig,
  { state, redirectUri }: AuthUrlInput,
) {
  return (
    AUTHORIZE_URL +
    "?" +
    encodeQuery({
      response_type: "code",
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      state,
      scope: scopes.join(" "),
    })
  );
}

type LinkedInToken = {
  access_token?: unknown;
  expires_in?: unknown;
  refresh_token?: unknown;
  refresh_token_expires_in?: unknown;
  scope?: unknown;
  error?: unknown;
  error_description?: unknown;
};

async function tokenRequest(
  cfg: ProviderConfig,
  params: Record<string, string>,
  action: "connect" | "refresh",
) {
  let res: Response;
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        ...params,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret || "",
      }),
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
  } catch {
    throw new ProviderError(
      action === "connect"
        ? "LinkedIn did not respond while connecting. Try again."
        : "LinkedIn did not respond while refreshing the connection. Try again.",
    );
  }
  const data = (await res.json().catch(() => null)) as LinkedInToken | null;
  if (!res.ok || !data || typeof data.access_token !== "string") {
    if (action === "refresh" && (res.status === 400 || res.status === 401))
      throw new ProviderError(
        "Your LinkedIn connection expired. Reconnect LinkedIn and try again.",
        { reconnect: true, status: res.status },
      );
    const detail = cleanProviderMessage(
      data?.error_description || data?.error,
      "LinkedIn rejected the token request.",
    );
    throw new ProviderError(
      action === "connect"
        ? "LinkedIn connection failed: " + detail
        : "Could not refresh LinkedIn: " + detail,
      { status: res.status },
    );
  }
  return data;
}

function tokenSet(data: LinkedInToken, previousRefresh?: string): TokenSet {
  const expires = Number(data.expires_in);
  return {
    accessToken: data.access_token as string,
    refreshToken:
      typeof data.refresh_token === "string"
        ? data.refresh_token
        : previousRefresh,
    expiresAt:
      Date.now() +
      (Number.isFinite(expires) && expires > 0 ? expires : 60 * 24 * 3600) *
        1000,
    scope: typeof data.scope === "string" ? data.scope : undefined,
  };
}

export async function exchange(
  cfg: ProviderConfig,
  { code, redirectUri }: ExchangeInput,
): Promise<TokenSet> {
  const data = await tokenRequest(
    cfg,
    { grant_type: "authorization_code", code, redirect_uri: redirectUri },
    "connect",
  );
  return tokenSet(data);
}

export async function refresh(
  cfg: ProviderConfig,
  tokens: StoredSession,
): Promise<TokenSet> {
  if (!tokens.refreshToken)
    throw new ProviderError(
      "Your LinkedIn connection expired. Reconnect LinkedIn and try again.",
      { reconnect: true },
    );
  // Refresh tokens are only issued to apps approved for programmatic refresh.
  const data = await tokenRequest(
    cfg,
    { grant_type: "refresh_token", refresh_token: tokens.refreshToken },
    "refresh",
  );
  return tokenSet(data, tokens.refreshToken);
}

export async function profile(
  _cfg: ProviderConfig,
  tokens: TokenSet,
): Promise<Account> {
  let res: Response;
  try {
    res = await fetch(USERINFO_URL, {
      headers: {
        Authorization: "Bearer " + tokens.accessToken,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
  } catch {
    throw new ProviderError(
      "LinkedIn did not respond while reading your profile.",
    );
  }
  const data = (await res.json().catch(() => null)) as {
    sub?: unknown;
    name?: unknown;
    given_name?: unknown;
    family_name?: unknown;
    picture?: unknown;
    preferred_username?: unknown;
    headline?: unknown;
  } | null;
  if (!res.ok || !data || data.sub === undefined || data.sub === null)
    throw new ProviderError(
      "Could not read your LinkedIn profile. Make sure the app has the openid and profile products.",
    );
  const joined = [data.given_name, data.family_name].filter(Boolean).join(" ");
  const name =
    (typeof data.name === "string" && data.name) || joined || "LinkedIn member";
  return {
    id: String(data.sub),
    name,
    handle:
      typeof data.preferred_username === "string"
        ? data.preferred_username.replace(/^@/, "")
        : "",
    avatar: typeof data.picture === "string" ? data.picture : undefined,
    headline:
      typeof data.headline === "string" && data.headline
        ? data.headline
        : "LinkedIn member",
  };
}

function linkedInError(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.message === "string")
      return cleanProviderMessage(record.message, fallback);
    if (typeof record.error_description === "string")
      return cleanProviderMessage(record.error_description, fallback);
  }
  return fallback;
}

async function sendPost(
  cfg: ProviderConfig,
  tokens: TokenSet,
  input: PublishInput,
  text: string,
) {
  if (!/^[A-Za-z0-9_-]+$/.test(input.account.id))
    throw new ProviderError(
      "Your LinkedIn profile ID is missing. Reconnect LinkedIn and try again.",
      { reconnect: true },
    );
  let res: Response;
  try {
    res = await fetch(POSTS_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + tokens.accessToken,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": cfg.version || DEFAULT_VERSION,
        Accept: "application/json",
      },
      body: JSON.stringify({
        // Personal profile only. This studio never posts as a company page.
        author: "urn:li:person:" + input.account.id,
        commentary: escapeLittle(text),
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
  } catch {
    throw new ProviderError(
      "LinkedIn did not confirm whether this post was created. Check your LinkedIn profile before trying again.",
      { ambiguous: true },
    );
  }
  const data = await res.json().catch(() => null);
  if (res.ok) {
    const id = res.headers.get("x-restli-id");
    if (!id)
      throw new ProviderError(
        "LinkedIn accepted the request but did not return a post ID. Check your profile before trying again.",
        { ambiguous: true },
      );
    return {
      id,
      url: "https://www.linkedin.com/feed/update/" + id + "/",
    };
  }
  if (res.status === 401)
    throw new ProviderError(
      "Your LinkedIn connection expired. Reconnect LinkedIn and try again.",
      { reconnect: true, status: 401 },
    );
  const detail = linkedInError(data, "LinkedIn rejected the post.");
  if (res.status >= 500 || res.status === 408)
    throw new ProviderError(
      "LinkedIn did not confirm whether this post was created. Check your LinkedIn profile before trying again.",
      { ambiguous: true, status: res.status },
    );
  if (res.status === 403)
    throw new ProviderError(
      "LinkedIn refused this post. Check that w_member_social is approved for your app. " +
        detail,
      { status: 403 },
    );
  if (res.status === 429)
    throw new ProviderError(
      "LinkedIn rate limit reached. Wait before trying again." +
        (detail !== "LinkedIn rejected the post." ? " " + detail : ""),
      { status: 429 },
    );
  throw new ProviderError(
    "LinkedIn rejected this post (" + res.status + "): " + detail,
    { status: res.status },
  );
}

export async function publish(
  cfg: ProviderConfig,
  tokens: TokenSet,
  input: PublishInput,
): Promise<PublishOutcome> {
  return publishChain(input, (text) => sendPost(cfg, tokens, input, text));
}

export const linkedinAdapter: Adapter = {
  id: "linkedin",
  label: "LinkedIn",
  scopes,
  authUrl,
  exchange,
  refresh,
  profile,
  publish,
};
