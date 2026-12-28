import { ProviderError } from "./errors.ts";
import type { PostedPart, PublishInput, PublishOutcome } from "./types.ts";

export type SendPart = (
  text: string,
  index: number,
  parentId: string | undefined,
) => Promise<{ id: string; url: string }>;

/**
 * Publish parts in order. Already-posted parts are never sent again. A clear
 * rejection leaves `unclearAt` undefined (so the remaining parts can be
 * resumed); a network error, timeout or 5xx marks that part as unclear so the
 * client never retries it automatically.
 */
export async function publishChain(
  input: PublishInput,
  send: SendPart,
): Promise<PublishOutcome> {
  const posted: PostedPart[] = input.posted.map((part) => ({ ...part }));
  let parentId = posted.length ? posted[posted.length - 1].id : undefined;
  for (let index = posted.length; index < input.parts.length; index++) {
    try {
      const result = await send(input.parts[index], index, parentId);
      posted.push({ index, id: result.id, url: result.url });
      parentId = result.id;
    } catch (error) {
      const known = error instanceof ProviderError;
      const ambiguous = known ? error.ambiguous : true;
      return {
        ok: false,
        posted,
        unclearAt: ambiguous ? index : undefined,
        error: known
          ? error.message
          : "The platform did not respond as expected. Check your account before trying again.",
        reconnect: known ? error.reconnect : false,
      };
    }
  }
  return { ok: true, posted };
}
