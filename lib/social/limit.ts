type Store = {
  hits: Map<string, number[]>;
  locks: Map<string, number>;
};

// Next can reload route modules in development; keep counters on globalThis.
const holder = globalThis as unknown as { __pingSocialLimits?: Store };
const store: Store = (holder.__pingSocialLimits ??= {
  hits: new Map(),
  locks: new Map(),
});

export const LIMITS = {
  authStart: { limit: 20, windowMs: 10 * 60 * 1000 },
  publish: { limit: 10, windowMs: 10 * 60 * 1000 },
  disconnect: { limit: 30, windowMs: 10 * 60 * 1000 },
} as const;

export function rateLimit(
  sessionId: string,
  bucket: string,
  limit: number,
  windowMs: number,
) {
  const key = sessionId + ":" + bucket;
  const now = Date.now();
  const hits = (store.hits.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    store.hits.set(key, hits);
    return {
      ok: false as const,
      retryAfter: Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000)),
    };
  }
  hits.push(now);
  store.hits.set(key, hits);
  if (store.hits.size > 5000) {
    for (const [k, list] of store.hits)
      if (!list.some((t) => now - t < windowMs)) store.hits.delete(k);
  }
  return { ok: true as const, retryAfter: 0 };
}

const LOCK_TTL_MS = 2 * 60 * 1000;

/** One publish at a time per browser session and platform. */
export function acquirePublishLock(key: string) {
  const now = Date.now();
  const started = store.locks.get(key);
  if (started && now - started < LOCK_TTL_MS) return false;
  store.locks.set(key, now);
  return true;
}

export function releasePublishLock(key: string) {
  store.locks.delete(key);
}

/** Test helper. */
export function resetSocialLimits() {
  store.hits.clear();
  store.locks.clear();
}
