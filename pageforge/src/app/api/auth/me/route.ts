import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { getQuotaState } from '@/lib/usage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  const quota = await getQuotaState(user.id, user.plan)
  return NextResponse.json({
    user: { id: user.id, email: user.email, plan: user.plan, createdAt: user.createdAt },
    quota: {
      monthlyUsed: quota.monthlyUsed,
      monthlyLimit: quota.monthlyLimit,
      resetsAt: quota.resetsAt,
    },
  })
}
