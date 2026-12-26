import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { razorpayVerifySchema } from '@/lib/validation'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Verify a Razorpay checkout result:
 * signature = HMAC_SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET).
 * On success marks the order PAID and upgrades the user's plan.
 * Requires RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET (owner-provided; unset here).
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'Sign in to complete a purchase.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = razorpayVerifySchema.safeParse(body)
  if (!parsed.success) {
    return apiError(422, 'bad_request', 'orderId, paymentId and signature are required.')
  }
  const { orderId, paymentId, signature } = parsed.data

  const order = await db.razorpayOrder.findFirst({
    where: { orderId, userId: user.id },
  })
  if (!order) return apiError(404, 'order_not_found', 'No matching order for this account.')

  // Idempotency: a PAID order has already been processed — never re-extend the
  // plan or double-activate. A FAILED order stays dead (its signature context
  // is no longer trustworthy; a new checkout creates a fresh order).
  if (order.status === 'PAID') {
    return NextResponse.json({ ok: true, plan: order.plan, alreadyProcessed: true })
  }
  if (order.status === 'FAILED') {
    return apiError(409, 'order_not_payable', 'This order previously failed verification and cannot be activated. Start a new checkout.')
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keySecret) {
    return apiError(
      503,
      'razorpay_not_configured',
      'Razorpay is not configured on this deployment (owner approval + KYC pending). Use the "Activate (demo)" button instead.',
    )
  }

  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  const ok = a.length === b.length && timingSafeEqual(a, b)
  if (!ok) {
    await db.razorpayOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } })
    return apiError(400, 'invalid_signature', 'Payment signature verification failed.')
  }

  await db.razorpayOrder.update({ where: { id: order.id }, data: { status: 'PAID', paymentId } })
  await db.user.update({
    where: { id: user.id },
    data: {
      plan: order.plan,
      planResetsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  })

  return NextResponse.json({ ok: true, plan: order.plan })
}
