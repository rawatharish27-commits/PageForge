import { describe, it, expect, afterAll } from 'vitest'
import { signSession, verifySession } from '@/lib/auth'

const prevEnv = process.env.NODE_ENV
const prevSecret = process.env.AUTH_SECRET
// NODE_ENV is typed read-only by Next; tests need to simulate production.
const env = process.env as unknown as Record<string, string | undefined>

afterAll(() => {
  env.NODE_ENV = prevEnv
  if (prevSecret === undefined) delete env.AUTH_SECRET
  else env.AUTH_SECRET = prevSecret
})

describe('session tokens', () => {
  it('round-trips a user id through sign/verify', async () => {
    process.env.AUTH_SECRET = 'vitest-secret-abcdef0123456789'
    const token = await signSession('user_123')
    expect(await verifySession(token)).toBe('user_123')
    expect(await verifySession(token + 'x')).toBeNull()
    expect(await verifySession('garbage')).toBeNull()
  })

  it('fails closed in production without AUTH_SECRET (S-1 regression)', async () => {
    env.NODE_ENV = 'production'
    delete env.AUTH_SECRET
    await expect(signSession('user_123')).rejects.toThrow(/AUTH_SECRET/)
  })

  it('rejects tokens signed with a different secret', async () => {
    env.AUTH_SECRET = 'secret-one'
    const token = await signSession('user_123')
    env.AUTH_SECRET = 'secret-two'
    expect(await verifySession(token)).toBeNull()
  })
})
