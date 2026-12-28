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

const AUTHORIZE_URL = "https://x.com/i/oauth2/authorize";
const TOKEN_URL = "https://api.x.com/2/oauth2/token";
const API_URL = "https://api.x.com/2";

export const scopes = [
  "tweet.read",
  "tweet.write",
  "users.read",
  "offline.access",
] as const;

export function authUrl(
  cfg: ProviderConfig,
  { state, codeChallenge, redirectUri }: AuthUrlInput,
) {
  if (!codeChallenge)
    throw new ProviderError("x.com sign-in needs a PKCE code challenge.");
  return (
    AUTHORIZE_URL +
    "?" +
    encodeQuery({
      response_type: "code",
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      scope: scopes.join(" "),
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    })
  );
}

type XTokenResponse = {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
  error?: unknown;
  error_description?: unknown;
};

async function tokenRequest(
  cfg: ProviderConfig,
  params: Record<string, string>,
  action: "connect" | "refresh",
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };
  const body = new URLSearchParams(params);
  if (cfg.clientSecret) {
    headers.Authorization =
      "Basic " +
      Buffer.from(cfg.clientId + ":" + cfg.clientSecret, "utf8").toString(
        "base64",
      );
  } else {
    // Public client (PKCE only): the client id goes in the body.
    body.set("client_id", cfg.clientId);
  }
  let res: Response;
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
  } catch {
    throw new ProviderError(
      action === "connect"
        ? "x.com did not respond while connecting. Try again."
        : "x.com did not respond while refreshing the connection. Try again.",
    );
  }
  const data = (await res.json().catch(() => null)) as XTokenResponse | null;
  if (!res.ok || !data || typeof data.access_token !== "string") {
    if (action === "refresh" && (res.status === 400 || res.status === 401))
      throw new ProviderError(
        "Your x.com connection expired. Reconnect x.com and try again.",
        { reconnect: true, status: res.status },
      );
    const detail = cleanProviderMessage(
      data?.error_description || data?.error,
      "x.com rejected the token request.",
    );
    throw new ProviderError(
      action === "connect"
        ? "x.com connection failed: " + detail
        : "Could not refresh x.com: " + detail,
      { status: res.status },
    );
  }
  return data;
}

function tokenSet(data: XTokenResponse, previousRefresh?: string): TokenSet {
  const expires = Number(data.expires_in);
  return {
    accessToken: data.access_token as string,
    refreshToken:
      typeof data.refresh_token === "string"
        ? data.refresh_token
        : previousRefresh,
    expiresAt:
      Date.now() +
      (Number.isFinite(expires) && expires > 0 ? expires : 7200) * 1000,
    scope: typeof data.scope === "string" ? data.scope : undefined,
  };
}

export async function exchange(
  cfg: ProviderConfig,
  { code, verifier, redirectUri }: ExchangeInput,
): Promise<TokenSet> {
  if (!verifier)
    throw new ProviderError("x.com sign-in needs a PKCE code verifier.");
  const data = await tokenRequest(
    cfg,
    {
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code_verifier: verifier,
    },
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
      "Your x.com connection expired. Reconnect x.com and try again.",
      { reconnect: true },
    );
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
    res = await fetch(
      API_URL + "/users/me?user.fields=id,name,username,profile_image_url",
      {
        headers: {
          Authorization: "Bearer " + tokens.accessToken,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(15000),
        redirect: "error",
      },
    );
  } catch {
    throw new ProviderError("x.com did not respond while reading your profile.");
  }
  const body = (await res.json().catch(() => null)) as {
    data?: {
      id?: unknown;
      name?: unknown;
      username?: unknown;
      profile_image_url?: unknown;
    };
    detail?: unknown;
    title?: unknown;
  } | null;
  const user = body?.data;
  if (
    !res.ok ||
    !user ||
    user.id === undefined ||
    typeof user.username !== "string"
  )
    throw new ProviderError(
      "Could not read your x.com profile: " +
        cleanProviderMessage(
          body?.detail || body?.title,
          "x.com rejected the profile request.",
        ),
    );
  return {
    id: String(user.id),
    name:
      typeof user.name === "string" && user.name ? user.name : user.username,
    handle: user.username.replace(/^@/, ""),
    avatar:
      typeof user.profile_image_url === "string"
        ? user.profile_image_url
        : undefined,
    profileUrl: "https://x.com/" + user.username.replace(/^@/, ""),
  };
}

function xError(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const errors = record.errors;
    if (Array.isArray(errors) && errors[0] && typeof errors[0] === "object") {
      const message = (errors[0] as Record<string, unknown>).message;
      if (typeof message === "string")
        return cleanProviderMessage(message, fallback);
    }
    for (const key of [
      "detail",
      "title",
      "error_description",
      "error",
      "message",
    ])
      if (typeof record[key] === "string")
        return cleanProviderMessage(record[key], fallback);
  }
  return fallback;
}

async function sendPost(
  tokens: TokenSet,
  account: Account,
  text: string,
  index: number,
  parentId: string | undefined,
) {
  let res: Response;
  try {
    res = await fetch(API_URL + "/tweets", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + tokens.accessToken,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(
        parentId
          ? { text, reply: { in_reply_to_tweet_id: parentId } }
          : { text },
      ),
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
  } catch {
    throw new ProviderError(
      "x.com did not confirm whether this post was created. Check your x.com account before trying again.",
      { ambiguous: true },
    );
  }
  const data = (await res.json().catch(() => null)) as {
    data?: { id?: unknown };
    errors?: unknown;
    detail?: unknown;
    title?: unknown;
  } | null;
  if (res.ok) {
    const id = data?.data?.id;
    if (id === undefined || id === null || String(id) === "")
      throw new ProviderError(
        "x.com accepted the request but did not return a post ID. Check your x.com account before trying again.",
        { ambiguous: true },
      );
    const postId = String(id);
    const handle = account.handle || "i";
    return { id: postId, url: "https://x.com/" + handle + "/status/" + postId };
  }
  if (res.status === 401)
    throw new ProviderError(
      "Your x.com connection expired. Reconnect x.com and try again.",
      { reconnect: true, status: 401 },
    );
  const detail = xError(data, "x.com rejected the post.");
  if (res.status >= 500 || res.status === 408)
    throw new ProviderError(
      "x.com did not confirm whether this post was created. Check your x.com account before trying again.",
      { ambiguous: true, status: res.status },
    );
  if (res.status === 429)
    throw new ProviderError(
      "x.com rate limit reached. Wait before trying again." +
        (detail !== "x.com rejected the post." ? " " + detail : ""),
      { status: 429 },
    );
  throw new ProviderError(
    "x.com rejected this post (" + res.status + "): " + detail,
    {
      status: res.status,
    },
  );
}

export async function publish(
  _cfg: ProviderConfig,
  tokens: TokenSet,
  input: PublishInput,
): Promise<PublishOutcome> {
  return publishChain(input, (text, index, parentId) =>
    sendPost(tokens, input.account, text, index, parentId),
  );
}

export const xAdapter: Adapter = {
  id: "x",
  label: "x.com",
  scopes,
  authUrl,
  exchange,
  refresh,
  profile,
  publish,
};
