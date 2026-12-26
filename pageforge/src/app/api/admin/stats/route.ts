import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { db } from '@/lib/db'
import { apiError } from '@/lib/errors'
import { rateLimit, clientIpFromRequest } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function adminTokenFrom(req: NextRequest): string | null {
  const header = req.headers.get('x-admin-token')
  if (header) return header
  const query = req.nextUrl.searchParams.get('token')
  return query
}

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Admin totals, protected by ADMIN_TOKEN (env).
 * Real Razorpay payments remain gated behind owner approval + KYC; the revenue
 * figure stays a placeholder (0) until live payments are switched on.
 */
export async function GET(req: NextRequest) {
  // Token brute-force protection: 5 attempts per minute per IP.
  const rl = rateLimit(`admin-stats:${clientIpFromRequest(req)}`, 5, 60_000)
  if (!rl.ok) {
    return apiError(429, 'rate_limited', `Too many attempts. Retry in ${rl.retryAfterSec}s.`, {
      'Retry-After': String(rl.retryAfterSec),
    })
  }

  const expected = process.env.ADMIN_TOKEN
  if (!expected) {
    return apiError(503, 'admin_unconfigured', 'ADMIN_TOKEN is not configured on this deployment.')
  }
  const provided = adminTokenFrom(req)
  if (!provided || !tokenMatches(provided, expected)) {
    return apiError(401, 'invalid_admin_token', 'A valid admin token is required (x-admin-token header or ?token=).')
  }

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  const [totalUsers, totalKeys, activeKeys, rendersThisMonth, totalRenders, recentSignups, recentEvents, paidOrders, failedPayments, planDistribution] =
    await Promise.all([
      db.user.count(),
      db.apiKey.count(),
      db.apiKey.count({ where: { revokedAt: null } }),
      db.usageEvent.count({ where: { status: { lt: 400 }, endpoint: { in: ['pdf', 'screenshot', 'demo_pdf'] }, createdAt: { gte: monthStart } } }),
      db.usageEvent.count(),
      db.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, email: true, plan: true, createdAt: true },
      }),
      db.usageEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { endpoint: true, status: true, bytes: true, durationMs: true, createdAt: true },
      }),
      db.razorpayOrder.count({ where: { status: 'PAID' } }),
      db.razorpayOrder.count({ where: { status: 'FAILED' } }),
      db.user.groupBy({ by: ['plan'], _count: { plan: true } }),
    ])

  // Revenue from verified payments only (PAID orders, INR paise).
  const paidAgg = await db.razorpayOrder.aggregate({
    _sum: { amount: true },
    where: { status: 'PAID' },
  })
  const revenueInr = (paidAgg._sum.amount ?? 0) / 100
  const INR_PER_USD = 83 // keep in sync with the order route until live FX
  const revenueUsd = Math.round((revenueInr / INR_PER_USD) * 100) / 100

  return NextResponse.json({
    totals: {
      users: totalUsers,
      keys: totalKeys,
      activeKeys,
      rendersThisMonth,
      totalRenders,
      paidOrders,
      failedPayments,
      revenueInr,
      revenueUsd,
    },
    planDistribution: planDistribution.map((p) => ({ plan: p.plan, users: p._count.plan })),
    payments: {
      gateway: 'razorpay',
      mode: 'test-intent',
      note: 'Revenue counts verified (PAID) Razorpay orders only. Real payments require owner approval and completed Razorpay KYC.',
    },
    recentSignups,
    recentEvents,
  })
}
