/**
 * In-memory fixed-window rate limiter.
 * Good enough for a single-process MVP; swap for Redis when horizontally scaling.
 */

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

let lastSweep = 0
function sweep(now: number): void {
  if (now - lastSweep < 60_000) return
  lastSweep = now
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

export interface RateLimitResult {
  ok: boolean
  remaining: number
  resetAt: number // epoch ms
  retryAfterSec: number
}

export function rateLimit(identifier: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  sweep(now)

  const existing = buckets.get(identifier)
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs
    buckets.set(identifier, { count: 1, resetAt })
    return { ok: true, remaining: limit - 1, resetAt, retryAfterSec: Math.ceil(windowMs / 1000) }
  }

  existing.count += 1
  const ok = existing.count <= limit
  return {
    ok,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  }
}

/** Best-effort client IP extraction behind the Caddy gateway. */
export function clientIpFromRequest(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) {
    const first = fwd.split(',')[0].trim()
    if (first) return first
  }
  return req.headers.get('x-real-ip') || 'unknown-ip'
}
