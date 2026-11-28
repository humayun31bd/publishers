const hits = new Map<string, { n: number; reset: number }>();

/** Simple in-memory limiter. Swap for Redis/Upstash in multi-instance deployments. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  h.n++;
  return h.n <= limit;
}
