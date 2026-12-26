export type PlanId = 'FREE' | 'STARTER' | 'GROWTH' | 'SCALE'

export interface PlanConfig {
  id: PlanId
  name: string
  priceMonthly: number // USD
  monthlyRenders: number
  blurb: string
  features: string[]
}

export const PLANS: Record<PlanId, PlanConfig> = {
  FREE: {
    id: 'FREE',
    name: 'Free',
    priceMonthly: 0,
    monthlyRenders: 100,
    blurb: 'For trying things out and small side projects.',
    features: [
      '100 renders / month',
      'HTML to PDF + URL screenshots',
      'A4 & Letter page sizes',
      'Community support',
    ],
  },
  STARTER: {
    id: 'STARTER',
    name: 'Starter',
    priceMonthly: 9,
    monthlyRenders: 1000,
    blurb: 'For indie hackers shipping real products.',
    features: [
      '1,000 renders / month',
      'Template variables',
      'Custom filenames & margins',
      'Email support',
    ],
  },
  GROWTH: {
    id: 'GROWTH',
    name: 'Growth',
    priceMonthly: 24,
    monthlyRenders: 5000,
    blurb: 'For growing SaaS teams with real volume.',
    features: [
      '5,000 renders / month',
      'Priority render queue',
      'PNG / JPEG screenshots',
      'Email support within 24h',
    ],
  },
  SCALE: {
    id: 'SCALE',
    name: 'Scale',
    priceMonthly: 49,
    monthlyRenders: 20000,
    blurb: 'For high-volume document pipelines.',
    features: [
      '20,000 renders / month',
      'Highest rate limits',
      '99.9% uptime target',
      'Priority support',
    ],
  },
}

export const PLAN_IDS: PlanId[] = ['FREE', 'STARTER', 'GROWTH', 'SCALE']

export function isPlanId(value: string): value is PlanId {
  return (PLAN_IDS as string[]).includes(value)
}

export function getPlan(plan: string): PlanConfig {
  return isPlanId(plan) ? PLANS[plan] : PLANS.FREE
}

/** Fixed rate limits applied per API key (requests per minute). */
export const RATE_LIMIT_PER_KEY_PER_MIN = 10
/** Rate limit for the public landing-page demo endpoint, per IP. */
export const DEMO_RATE_LIMIT_PER_IP_PER_MIN = 5
/** Maximum request body size accepted by render endpoints (2 MB). */
export const MAX_BODY_BYTES = 2 * 1024 * 1024
/** Render timeout in milliseconds. */
export const RENDER_TIMEOUT_MS = 30_000
