import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { db } from '@/lib/db'
import { apiError } from '@/lib/errors'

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

  const [totalUsers, totalKeys, activeKeys, rendersThisMonth, totalRenders, recentSignups, recentEvents] =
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
    ])

  return NextResponse.json({
    totals: {
      users: totalUsers,
      keys: totalKeys,
      activeKeys,
      rendersThisMonth,
      totalRenders,
      revenueUsd: 0, // placeholder — real payments gated on owner approval + Razorpay KYC
    },
    payments: {
      gateway: 'razorpay',
      mode: 'test-intent',
      note: 'Real payments require owner approval and completed Razorpay KYC (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET unset).',
    },
    recentSignups,
    recentEvents,
  })
}
