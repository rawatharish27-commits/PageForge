import { db } from '@/lib/db'
import { getPlan, RENDER_TIMEOUT_MS } from '@/lib/plans'

export type UsageEndpoint = 'pdf' | 'screenshot' | 'demo_pdf'

export async function logUsage(input: {
  userId?: string | null
  apiKeyId?: string | null
  endpoint: UsageEndpoint
  status: number
  bytes?: number
  durationMs?: number
}): Promise<void> {
  try {
    await db.usageEvent.create({
      data: {
        userId: input.userId ?? null,
        apiKeyId: input.apiKeyId ?? null,
        endpoint: input.endpoint,
        status: input.status,
        bytes: input.bytes ?? 0,
        durationMs: input.durationMs ?? 0,
      },
    })
  } catch {
    // Usage logging must never break the render response.
  }
}

function startOfMonth(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0)
}

export interface QuotaState {
  plan: string
  monthlyLimit: number
  monthlyUsed: number
  resetsAt: Date
  exceeded: boolean
}

/** Count successful renders in the current calendar month and compare with plan quota. */
export async function getQuotaState(userId: string, plan: string): Promise<QuotaState> {
  const planConfig = getPlan(plan)
  const monthlyUsed = await db.usageEvent.count({
    where: {
      userId,
      status: { lt: 400 },
      endpoint: { in: ['pdf', 'screenshot', 'demo_pdf'] },
      createdAt: { gte: startOfMonth() },
    },
  })
  return {
    plan,
    monthlyLimit: planConfig.monthlyRenders,
    monthlyUsed,
    resetsAt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1),
    exceeded: monthlyUsed >= planConfig.monthlyRenders,
  }
}

export async function checkQuota(userId: string, plan: string): Promise<QuotaState> {
  const state = await getQuotaState(userId, plan)
  if (state.exceeded) {
    const err = new Error(`Monthly quota exceeded: ${state.monthlyUsed}/${state.monthlyLimit} renders used on the ${state.plan} plan.`) as Error & { status?: number; code?: string }
    err.status = 402
    err.code = 'quota_exceeded'
    throw err
  }
  return state
}

export interface DailyUsagePoint {
  date: string // YYYY-MM-DD
  renders: number
}

export async function getDailyUsage(userId: string, days = 14): Promise<DailyUsagePoint[]> {
  const since = new Date()
  since.setDate(since.getDate() - (days - 1))
  since.setHours(0, 0, 0, 0)

  const events = await db.usageEvent.findMany({
    where: {
      userId,
      status: { lt: 400 },
      createdAt: { gte: since },
    },
    select: { createdAt: true },
  })

  const byDay = new Map<string, number>()
  for (let i = 0; i < days; i++) {
    const d = new Date(since)
    d.setDate(since.getDate() + i)
    byDay.set(d.toISOString().slice(0, 10), 0)
  }
  for (const ev of events) {
    const key = ev.createdAt.toISOString().slice(0, 10)
    if (byDay.has(key)) byDay.set(key, (byDay.get(key) ?? 0) + 1)
  }
  return Array.from(byDay.entries()).map(([date, renders]) => ({ date, renders }))
}

export { RENDER_TIMEOUT_MS }
