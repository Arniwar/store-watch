// Per-process guard for small installations. Use an edge limiter for public traffic.
const buckets = new Map<string, { count: number; reset: number }>();
export function allowed(key: string, limit: number, now = Date.now()) {
  const active = buckets.get(key);
  if (active && active.reset > now) return ++active.count <= limit;
  if (buckets.size >= 4096) {
    for (const [id, bucket] of buckets) if (bucket.reset <= now) buckets.delete(id);
    if (buckets.size >= 4096) return false;
  }
  buckets.set(key, { count: 1, reset: now + 60_000 });
  return true;
}
