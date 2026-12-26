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

const AUTHORIZE_URL = "https://threads.com/oauth/authorize";
const GRAPH = "https://graph.threads.com";
const API = GRAPH + "/v1.0";

/**
 * The two scopes requested by default. Docs:
 * https://developers.facebook.com/docs/threads/get-started/get-access-tokens-and-permissions
 * Creating a reply with reply_to_id additionally needs threads_manage_replies;
 * set THREADS_MANAGE_REPLIES=true once your app has that permission.
 */
export const scopes = ["threads_basic", "threads_content_publish"] as const;
export const replyScope = "threads_manage_replies";

export function requestedScopes(cfg: ProviderConfig) {
  return cfg.manageReplies ? [...scopes, replyScope] : [...scopes];
}

export function authUrl(
  cfg: ProviderConfig,
  { state, redirectUri }: AuthUrlInput,
) {
  return (
    AUTHORIZE_URL +
    "?" +
    encodeQuery({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      scope: requestedScopes(cfg).join(","),
      response_type: "code",
      state,
    })
  );
}

function threadsError(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const nested = record.error;
    if (nested && typeof nested === "object") {
      const message = (nested as Record<string, unknown>).message;
      if (typeof message === "string")
        return cleanProviderMessage(message, fallback);
    }
    for (const key of [
      "error_message",
      "error_description",
      "message",
      "error",
    ])
      if (typeof record[key] === "string")
        return cleanProviderMessage(record[key], fallback);
  }
  return fallback;
}

/** Threads POST endpoints document multipart form fields. */
function postForm(url: string, fields: Record<string, string>) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  return fetch(url, {
    method: "POST",
    headers: { Accept: "application/json" },
    body,
    signal: AbortSignal.timeout(15000),
    redirect: "error",
  });
}

async function getJson(
  url: string,
  action: "connect" | "refresh" | "permalink",
) {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(action === "permalink" ? 8000 : 15000),
      redirect: "error",
    });
    const data = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    return { res, data };
  } catch {
    throw new ProviderError(
      action === "connect"
        ? "Threads did not respond while connecting. Try again."
        : action === "refresh"
          ? "Threads did not respond while refreshing the connection. Try again."
          : "Threads did not respond.",
    );
  }
}

export async function exchange(
  cfg: ProviderConfig,
  { code, redirectUri }: ExchangeInput,
): Promise<TokenSet> {
  // Threads appends "#_" to the authorization code; strip it before exchange.
  const cleanCode = code.replace(/#_$/, "");
  let res: Response;
  try {
    res = await postForm(GRAPH + "/oauth/access_token", {
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret || "",
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code: cleanCode,
    });
  } catch {
    throw new ProviderError(
      "Threads did not respond while connecting. Try again.",
    );
  }
  const short = (await res.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!res.ok || !short || typeof short.access_token !== "string")
    throw new ProviderError(
      "Threads connection failed: " +
        threadsError(short, "Threads rejected the authorization code."),
      { status: res.status },
    );

  // Short-lived tokens last about an hour; exchange for a 60-day token.
  const { res: longRes, data: long } = await getJson(
    GRAPH +
      "/access_token?" +
      encodeQuery({
        grant_type: "th_exchange_token",
        client_secret: cfg.clientSecret || "",
        access_token: short.access_token,
      }),
    "connect",
  );
  if (!longRes.ok || !long || typeof long.access_token !== "string")
    throw new ProviderError(
      "Threads connected, but the long-lived token could not be issued: " +
        threadsError(long, "try again."),
      { status: longRes.status },
    );
  const expires = Number(long.expires_in);
  return {
    accessToken: long.access_token,
    expiresAt:
      Date.now() +
      (Number.isFinite(expires) && expires > 0 ? expires : 60 * 24 * 3600) *
        1000,
  };
}

export async function refresh(
  _cfg: ProviderConfig,
  tokens: StoredSession,
): Promise<TokenSet> {
  const { res, data } = await getJson(
    GRAPH +
      "/refresh_access_token?" +
      encodeQuery({
        grant_type: "th_refresh_token",
        access_token: tokens.accessToken,
      }),
    "refresh",
  );
  if (!res.ok || !data || typeof data.access_token !== "string") {
    if (res.status === 400 || res.status === 401 || res.status === 403)
      throw new ProviderError(
        "Your Threads connection expired. Reconnect Threads and try again.",
        { reconnect: true, status: res.status },
      );
    throw new ProviderError(
      "Could not refresh Threads: " +
        threadsError(data, "Threads rejected the refresh request."),
      { status: res.status },
    );
  }
  const expires = Number(data.expires_in);
  return {
    accessToken: data.access_token,
    expiresAt:
      Date.now() +
      (Number.isFinite(expires) && expires > 0 ? expires : 60 * 24 * 3600) *
        1000,
  };
}

export async function profile(
  _cfg: ProviderConfig,
  tokens: TokenSet,
): Promise<Account> {
  const { res, data } = await getJson(
    API +
      "/me?fields=id,username,name,threads_profile_picture_url&" +
      encodeQuery({ access_token: tokens.accessToken }),
    "connect",
  );
  if (!res.ok || !data || data.id === undefined || data.id === null)
    throw new ProviderError(
      "Could not read your Threads profile: " +
        threadsError(data, "Threads rejected the profile request."),
      { status: res.status },
    );
  const username =
    typeof data.username === "string" ? data.username.replace(/^@/, "") : "";
  return {
    id: String(data.id),
    name:
      (typeof data.name === "string" && data.name) ||
      username ||
      "Threads user",
    handle: username,
    avatar:
      typeof data.threads_profile_picture_url === "string"
        ? data.threads_profile_picture_url
        : undefined,
    profileUrl: username ? "https://www.threads.com/@" + username : undefined,
  };
}

async function createContainer(
  tokens: TokenSet,
  account: Account,
  text: string,
  parentId: string | undefined,
) {
  const fields: Record<string, string> = {
    media_type: "TEXT",
    text,
    access_token: tokens.accessToken,
  };
  if (parentId) fields.reply_to_id = parentId;
  let res: Response;
  try {
    res = await postForm(
      API + "/" + encodeURIComponent(account.id) + "/threads",
      fields,
    );
  } catch {
    // A container is not a public post, so this is safe to resume.
    throw new ProviderError(
      "Threads did not respond while preparing this post. Nothing was published; you can try again.",
    );
  }
  const data = (await res.json().catch(() => null)) as
    | ({
        id?: unknown;
      } & Record<string, unknown>)
    | null;
  if (!res.ok) {
    if (res.status === 401)
      throw new ProviderError(
        "Your Threads connection expired. Reconnect Threads and try again.",
        { reconnect: true, status: 401 },
      );
    const detail = threadsError(data, "Threads rejected the post.");
    if (res.status === 429)
      throw new ProviderError(
        "Threads rate limit reached. Wait before trying again." +
          (detail !== "Threads rejected the post." ? " " + detail : ""),
        { status: 429 },
      );
    if (res.status === 403)
      throw new ProviderError(
        "Threads refused this post. Check that threads_content_publish" +
          (parentId ? " and threads_manage_replies are" : " is") +
          " approved for your app. " +
          detail,
        { status: 403 },
      );
    throw new ProviderError(
      "Threads rejected this post (" + res.status + "): " + detail,
      { status: res.status },
    );
  }
  if (data?.id === undefined || data.id === null || String(data.id) === "")
    throw new ProviderError(
      "Threads did not return a container ID. Nothing was published; you can try again.",
    );
  return String(data.id);
}

async function publishContainer(
  tokens: TokenSet,
  account: Account,
  containerId: string,
) {
  let res: Response;
  try {
    res = await postForm(
      API + "/" + encodeURIComponent(account.id) + "/threads_publish",
      { creation_id: containerId, access_token: tokens.accessToken },
    );
  } catch {
    throw new ProviderError(
      "Threads did not confirm whether this post was created. Check your Threads profile before trying again.",
      { ambiguous: true },
    );
  }
  const data = (await res.json().catch(() => null)) as
    | ({
        id?: unknown;
      } & Record<string, unknown>)
    | null;
  if (res.ok) {
    if (data?.id === undefined || data.id === null || String(data.id) === "")
      throw new ProviderError(
        "Threads accepted the publish request but did not return a post ID. Check your Threads profile before trying again.",
        { ambiguous: true },
      );
    return String(data.id);
  }
  if (res.status === 401)
    throw new ProviderError(
      "Your Threads connection expired. Reconnect Threads and try again.",
      { reconnect: true, status: 401 },
    );
  const detail = threadsError(data, "Threads rejected the post.");
  if (res.status >= 500 || res.status === 408)
    throw new ProviderError(
      "Threads did not confirm whether this post was created. Check your Threads profile before trying again.",
      { ambiguous: true, status: res.status },
    );
  if (res.status === 429)
    throw new ProviderError(
      "Threads rate limit reached. Wait before trying again." +
        (detail !== "Threads rejected the post." ? " " + detail : ""),
      { status: 429 },
    );
  throw new ProviderError(
    "Threads rejected this post (" + res.status + "): " + detail,
    { status: res.status },
  );
}

async function permalinkFor(
  tokens: TokenSet,
  account: Account,
  postId: string,
) {
  try {
    const res = await fetch(
      API +
        "/" +
        encodeURIComponent(postId) +
        "?fields=permalink&" +
        encodeQuery({ access_token: tokens.accessToken }),
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      },
    );
    const data = (await res.json().catch(() => null)) as {
      permalink?: unknown;
    } | null;
    if (
      res.ok &&
      typeof data?.permalink === "string" &&
      /^https?:\/\//.test(data.permalink)
    )
      return data.permalink;
  } catch {
    // The post exists; fall back to the profile link below.
  }
  return (
    account.profileUrl || "https://www.threads.com/@" + (account.handle || "me")
  );
}

export async function publish(
  _cfg: ProviderConfig,
  tokens: TokenSet,
  input: PublishInput,
): Promise<PublishOutcome> {
  return publishChain(input, async (text, _index, parentId) => {
    const containerId = await createContainer(
      tokens,
      input.account,
      text,
      parentId,
    );
    const postId = await publishContainer(tokens, input.account, containerId);
    const url = await permalinkFor(tokens, input.account, postId);
    return { id: postId, url };
  });
}

export const threadsAdapter: Adapter = {
  id: "threads",
  label: "Threads",
  scopes,
  authUrl,
  exchange,
  refresh,
  profile,
  publish,
};
