export class ProviderError extends Error {
  /** The provider may have acted even though we did not get a clear answer. */
  ambiguous: boolean;
  /** The access token is missing, expired or revoked. */
  reconnect: boolean;
  status?: number;

  constructor(
    message: string,
    options: { ambiguous?: boolean; reconnect?: boolean; status?: number } = {},
  ) {
    super(message);
    this.name = "ProviderError";
    this.ambiguous = options.ambiguous ?? false;
    this.reconnect = options.reconnect ?? false;
    this.status = options.status;
  }
}

/** Keep provider messages short and free of anything that looks like a key. */
export function cleanProviderMessage(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const line = value.replace(/\s+/g, " ").trim();
  if (!line) return fallback;
  if (
    /(?:bearer\s+\S{12,}|gh[pousr]_|github_pat_|sk-[A-Za-z0-9]|-----BEGIN)/i.test(
      line,
    )
  )
    return fallback;
  return line.slice(0, 240);
}
