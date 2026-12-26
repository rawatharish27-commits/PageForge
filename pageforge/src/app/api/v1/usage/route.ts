import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyBearerKey } from '@/lib/apikeys'
import { apiError } from '@/lib/errors'
import { getQuotaState, getDailyUsage } from '@/lib/usage'
import { effectivePlan, getPlan, PLAN_RATE_LIMITS } from '@/lib/plans'
import { rateLimit } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Machine-readable usage endpoint for API consumers (same Bearer auth as the
 * render endpoints). Lets integrations poll their own quota and back off
 * before hitting 402/429.
 */
export async function GET(req: NextRequest) {
  const key = await verifyBearerKey(req.headers.get('authorization'))
  if (!key) {
    return apiError(401, 'invalid_api_key', 'Missing or invalid API key. Send "Authorization: Bearer pf_live_...".')
  }

  const rl = rateLimit(`usage:${key.id}`, 30, 60_000)
  if (!rl.ok) {
    return apiError(429, 'rate_limited', `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.`, {
      'Retry-After': String(rl.retryAfterSec),
    })
  }

  const owner = await db.user.findUnique({
    where: { id: key.userId },
    select: { id: true, plan: true, planResetsAt: true },
  })
  if (!owner) {
    return apiError(401, 'invalid_api_key', 'This API key no longer belongs to an active account.')
  }

  const plan = effectivePlan(owner.plan, owner.planResetsAt)
  const planConfig = getPlan(plan)
  const [quota, daily] = await Promise.all([
    getQuotaState(owner.id, plan),
    getDailyUsage(owner.id, 14),
  ])

  return NextResponse.json(
    {
      plan: plan,
      monthlyUsed: quota.monthlyUsed,
      monthlyLimit: quota.monthlyLimit,
      monthlyRemaining: Math.max(0, quota.monthlyLimit - quota.monthlyUsed),
      resetsAt: quota.resetsAt,
      rateLimitPerMinute: PLAN_RATE_LIMITS[planConfig.id],
      daily,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
