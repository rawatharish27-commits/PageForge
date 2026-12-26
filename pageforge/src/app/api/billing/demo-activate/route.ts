import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { demoActivateSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DEMO — no payment: switches the signed-in user's plan immediately.
 * Exists because Razorpay keys are intentionally unset in this sandbox.
 * The response is clearly labeled so the demo state is never mistaken for a
 * real purchase. Real payments require owner approval + Razorpay KYC.
 */
export async function POST(req: NextRequest) {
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
