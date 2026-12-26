import { describe, it, expect, beforeEach } from 'vitest'
import { rateLimit } from '@/lib/ratelimit'

let counter = 0
const bucketId = () => `test-${++counter}`

describe('rateLimit (fixed window)', () => {
  it('allows up to the limit then blocks', () => {
    const id = bucketId()
    for (let i = 1; i <= 5; i++) {
      const r = rateLimit(id, 5, 60_000)
      expect(r.ok).toBe(true)
    }
    const blocked = rateLimit(id, 5, 60_000)
    expect(blocked.ok).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.retryAfterSec).toBeGreaterThan(0)
  })

  it('resets after the window elapses', () => {
    const id = bucketId()
    for (let i = 0; i < 3; i++) rateLimit(id, 2, 10)
    expect(rateLimit(id, 2, 10).ok).toBe(false)
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(rateLimit(id, 2, 10).ok).toBe(true)
        resolve()
      }, 15)
    })
  })

  it('tracks identifiers independently', () => {
    const a = bucketId()
    const b = bucketId()
    rateLimit(a, 1, 60_000)
    expect(rateLimit(a, 1, 60_000).ok).toBe(false)
    expect(rateLimit(b, 1, 60_000).ok).toBe(true)
  })
})
