export const SOCIAL_PLATFORMS = ["x", "linkedin", "threads"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export type Account = {
  id: string;
  name: string;
  /** Handle without the leading @. For LinkedIn this is the headline. */
  handle: string;
  avatar?: string;
  headline?: string;
  profileUrl?: string;
};

export type TokenSet = {
  accessToken: string;
  refreshToken?: string;
  /** Unix epoch milliseconds. */
  expiresAt?: number;
  scope?: string;
};

export type StoredSession = TokenSet & {
  v: 1;
  account: Account;
  connectedAt: number;
  refreshedAt?: number;
};

export type OAuthState = {
  v: 1;
  state: string;
  verifier?: string;
  createdAt: number;
};

export type PostedPart = {
  index: number;
  id: string;
  url: string;
};

export type PublishInput = {
  parts: string[];
  /** Parts already published before this request; resume from posted.length. */
  posted: PostedPart[];
  account: Account;
};

export type PublishOutcome = {
  ok: boolean;
  posted: PostedPart[];
  /** Index of a part whose outcome is unclear (network error, timeout, 5xx). */
  unclearAt?: number;
  error?: string;
  reconnect?: boolean;
};

export type ProviderConfig = {
  clientId: string;
  clientSecret?: string;
  redirectUri?: string;
  version?: string;
  /** Threads only: request threads_manage_replies so reply chains can be published. */
  manageReplies?: boolean;
};

export type AuthUrlInput = {
  state: string;
  codeChallenge?: string;
  redirectUri: string;
};

export type ExchangeInput = {
  code: string;
  verifier?: string;
  redirectUri: string;
};

export type Adapter = {
  id: SocialPlatform;
  label: string;
  scopes: readonly string[];
  authUrl(cfg: ProviderConfig, input: AuthUrlInput): string;
  exchange(cfg: ProviderConfig, input: ExchangeInput): Promise<TokenSet>;
  refresh(cfg: ProviderConfig, tokens: StoredSession): Promise<TokenSet>;
  profile(cfg: ProviderConfig, tokens: TokenSet): Promise<Account>;
  publish(
    cfg: ProviderConfig,
    tokens: TokenSet,
    input: PublishInput,
  ): Promise<PublishOutcome>;
};

export type PublicAccount = Account;

export type PlatformStatus = {
  configured: boolean;
  account: PublicAccount | null;
};

export type AccountsResponse = {
  accounts: Record<SocialPlatform, PlatformStatus>;
};
