import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { demoActivateSchema } from '@/lib/validation'
import { demoBillingEnabled } from '@/lib/plans'
import { rateLimit } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DEMO — no payment: switches the signed-in user's plan immediately.
 * Only exists because Razorpay credentials are owner-gated. Disabled unless
 * demo billing is enabled (DEMO_BILLING=1, or non-production by default), so
 * a simulated plan activation can never run on a live deployment.
 */
export async function POST(req: NextRequest) {
  if (!demoBillingEnabled()) {
    return apiError(
      403,
      'demo_billing_disabled',
      'Demo plan activation is disabled on this deployment. Purchase plans with real payments once the payment gateway is configured.',
    )
  }

  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'Sign in first to activate a demo plan.')

  const rl = rateLimit(`demo-activate:${user.id}`, 10, 60_000)
  if (!rl.ok) return apiError(429, 'rate_limited', 'Too many plan changes. Retry in a minute.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = demoActivateSchema.safeParse(body)
  if (!parsed.success) {
    return apiError(422, 'bad_request', 'plan must be one of FREE, STARTER, GROWTH, SCALE.')
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      plan: parsed.data.plan,
      planResetsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    select: { id: true, email: true, plan: true, planResetsAt: true },
  })

  return NextResponse.json({
    demo: true,
    note: 'DEMO — no payment was collected. Plan switched for testing.',
    user: updated,
  })
}
