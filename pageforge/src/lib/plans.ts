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
      '20 requests/min rate limit',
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
      '60 requests/min rate limit',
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
      '120 requests/min rate limit',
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

/**
 * The plan a user actually holds right now.
 * Paid plans expire after 30 days (planResetsAt); expired plans fall back to
 * FREE everywhere quota is enforced or displayed. The stored `plan` string is
 * kept for billing history but never grants quota after expiry.
 */
export function effectivePlan(plan: string, planResetsAt: Date | null | undefined): PlanId {
  const id = isPlanId(plan) ? plan : 'FREE'
  if (id === 'FREE') return 'FREE'
  if (!planResetsAt || planResetsAt.getTime() < Date.now()) return 'FREE'
  return id
}

/**
 * Demo billing ("Activate (demo)" — plan switch without payment) exists only
 * because Razorpay credentials are owner-gated. It is enabled by default in
 * local/dev environments, and must be explicitly enabled with DEMO_BILLING=1
 * in production. Production default is OFF so a simulated plan activation can
 * never run on a live deployment.
 */
export function demoBillingEnabled(): boolean {
  if (process.env.DEMO_BILLING === '1') return true
  if (process.env.DEMO_BILLING === '0') return false
  return process.env.NODE_ENV !== 'production'
}

/** Whether the deployment has Razorpay credentials configured. */
export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
}

/** Fixed rate limits applied per API key (requests per minute), by plan. */
export const PLAN_RATE_LIMITS: Record<PlanId, number> = {
  FREE: 10,
  STARTER: 20,
  GROWTH: 60,
  SCALE: 120,
}
/** Rate limit for the public landing-page demo endpoint, per IP. */
export const DEMO_RATE_LIMIT_PER_IP_PER_MIN = 5
/** Maximum request body size accepted by render endpoints (2 MB). */
export const MAX_BODY_BYTES = 2 * 1024 * 1024
/** Render timeout in milliseconds. */
export const RENDER_TIMEOUT_MS = 30_000
