import { describe, it, expect } from 'vitest'
import { effectivePlan, getPlan, PLAN_RATE_LIMITS, PLAN_IDS, demoBillingEnabled, razorpayConfigured } from '@/lib/plans'

describe('effectivePlan', () => {
  const future = new Date(Date.now() + 30 * 24 * 3600 * 1000)
  const past = new Date(Date.now() - 1000)

  it('returns the plan while planResetsAt is in the future', () => {
    expect(effectivePlan('GROWTH', future)).toBe('GROWTH')
    expect(effectivePlan('SCALE', future)).toBe('SCALE')
  })

  it('falls back to FREE when the plan window expired (B-1 regression)', () => {
    expect(effectivePlan('GROWTH', past)).toBe('FREE')
    expect(effectivePlan('STARTER', null)).toBe('FREE')
    expect(effectivePlan('STARTER', undefined)).toBe('FREE')
  })

  it('treats unknown plan strings as FREE', () => {
    expect(effectivePlan('ELITE', future)).toBe('FREE')
    expect(effectivePlan('', future)).toBe('FREE')
    expect(effectivePlan("GROWTH'; DROP TABLE users;--", future)).toBe('FREE')
  })

  it('FREE stays FREE regardless of expiry', () => {
    expect(effectivePlan('FREE', null)).toBe('FREE')
  })
})

describe('plan configuration', () => {
  it('has a rate limit for every plan', () => {
    for (const id of PLAN_IDS) {
      expect(PLAN_RATE_LIMITS[id]).toBeGreaterThan(0)
    }
  })

  it('rate limits are non-decreasing with plan tier', () => {
    expect(PLAN_RATE_LIMITS.FREE).toBeLessThanOrEqual(PLAN_RATE_LIMITS.STARTER)
    expect(PLAN_RATE_LIMITS.STARTER).toBeLessThanOrEqual(PLAN_RATE_LIMITS.GROWTH)
    expect(PLAN_RATE_LIMITS.GROWTH).toBeLessThanOrEqual(PLAN_RATE_LIMITS.SCALE)
  })

  it('mission pricing is reflected in plan configs', () => {
    expect(getPlan('FREE').priceMonthly).toBe(0)
    expect(getPlan('STARTER').priceMonthly).toBe(9)
    expect(getPlan('GROWTH').priceMonthly).toBe(24)
    expect(getPlan('SCALE').priceMonthly).toBe(49)
    expect(getPlan('GROWTH').monthlyRenders).toBe(5000)
  })

  it('getPlan falls back to FREE for garbage input', () => {
    expect(getPlan('nope').id).toBe('FREE')
  })
})

describe('environment gates', () => {
  const env = process.env as unknown as Record<string, string | undefined>

  it('demo billing defaults off in production and on in dev', () => {
    const prevNodeEnv = process.env.NODE_ENV
    const prevDemo = process.env.DEMO_BILLING
    try {
      env.NODE_ENV = 'production'
      delete env.DEMO_BILLING
      expect(demoBillingEnabled()).toBe(false) // S-2: never on by default in prod
      env.DEMO_BILLING = '1'
      expect(demoBillingEnabled()).toBe(true)
      env.DEMO_BILLING = '0'
      expect(demoBillingEnabled()).toBe(false)
      env.NODE_ENV = 'development'
      delete env.DEMO_BILLING
      expect(demoBillingEnabled()).toBe(true)
    } finally {
      env.NODE_ENV = prevNodeEnv
      if (prevDemo === undefined) delete env.DEMO_BILLING
      else env.DEMO_BILLING = prevDemo
    }
  })

  it('razorpayConfigured requires both key id and secret', () => {
    const prev = { id: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET }
    try {
      delete process.env.RAZORPAY_KEY_ID
      delete process.env.RAZORPAY_KEY_SECRET
      expect(razorpayConfigured()).toBe(false)
      process.env.RAZORPAY_KEY_ID = 'rzp_test_x'
      expect(razorpayConfigured()).toBe(false)
      process.env.RAZORPAY_KEY_SECRET = 'shh'
      expect(razorpayConfigured()).toBe(true)
    } finally {
      if (prev.id === undefined) delete process.env.RAZORPAY_KEY_ID
      else process.env.RAZORPAY_KEY_ID = prev.id
      if (prev.secret === undefined) delete process.env.RAZORPAY_KEY_SECRET
      else process.env.RAZORPAY_KEY_SECRET = prev.secret
    }
  })
})
