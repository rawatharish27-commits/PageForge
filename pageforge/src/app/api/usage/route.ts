import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { getQuotaState, getDailyUsage } from '@/lib/usage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  const [quota, daily] = await Promise.all([
    getQuotaState(user.id, user.plan),
    getDailyUsage(user.id, 14),
  ])

  return NextResponse.json({
    plan: user.plan,
    monthlyUsed: quota.monthlyUsed,
    monthlyLimit: quota.monthlyLimit,
    resetsAt: quota.resetsAt,
    daily,
  })
}
