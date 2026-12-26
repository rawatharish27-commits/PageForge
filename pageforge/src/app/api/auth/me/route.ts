import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { getQuotaState } from '@/lib/usage'
import { effectivePlan } from '@/lib/plans'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  // Paid plans expire after 30 days; the effective plan is what quota and the
  // UI must reflect everywhere.
  const plan = effectivePlan(user.plan, user.planResetsAt)
  const quota = await getQuotaState(user.id, plan)
  return NextResponse.json({
    user: { id: user.id, email: user.email, plan, createdAt: user.createdAt },
    quota: {
      monthlyUsed: quota.monthlyUsed,
      monthlyLimit: quota.monthlyLimit,
      resetsAt: quota.resetsAt,
    },
  })
}
