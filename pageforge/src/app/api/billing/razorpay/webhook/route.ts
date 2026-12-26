import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { db } from '@/lib/db'
import { apiError } from '@/lib/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Razorpay webhook receiver — the reconciliation path for payments whose
 * browser session never returns to /verify (closed tab, network loss).
 *
 * Security:
 * - Raw body is read BEFORE parsing (signature is computed over exact bytes).
 * - X-Razorpay-Signature = HMAC_SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET),
 *   compared timing-safely. Unsigned/invalid requests are rejected 401.
 * - Processing is idempotent: order status transitions act as the dedupe gate
 *   (an order can only move CREATED → PAID once; repeat events are no-ops).
 *
 * Requires RAZORPAY_WEBHOOK_SECRET (set by the owner alongside live keys).
 */
export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret) {
    return apiError(503, 'webhook_not_configured', 'Webhook secret is not configured on this deployment.')
  }

  const raw = await req.text()

  // Cap webhook bodies (events are small JSON documents).
  if (Buffer.byteLength(raw, 'utf8') > 256 * 1024) {
    return apiError(422, 'payload_too_large', 'Webhook body too large.')
  }

  const signature = req.headers.get('x-razorpay-signature') ?? ''
  const expected = createHmac('sha256', secret).update(raw).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  if (b.length !== a.length || !timingSafeEqual(a, b)) {
    return apiError(401, 'invalid_signature', 'Webhook signature verification failed.')
  }

  let event: {
    event?: string
    payload?: {
      order?: { entity?: { id?: string } }
      payment?: { entity?: { order_id?: string; id?: string } }
    }
  }
  try {
    event = JSON.parse(raw)
  } catch {
    return apiError(422, 'invalid_json', 'Webhook body must be valid JSON.')
  }

  const orderId = event.payload?.order?.entity?.id ?? event.payload?.payment?.entity?.order_id
  if (!orderId) {
    // Not an order-scoped event (e.g. refund.settled) — acknowledged, ignored.
    return NextResponse.json({ ok: true, handled: false })
  }

  const order = await db.razorpayOrder.findFirst({ where: { orderId } })
  if (!order) {
    // Unknown order id: acknowledge so Razorpay stops retrying; log locally.
    console.warn(`[webhook] unknown order id ${orderId}`)
    return NextResponse.json({ ok: true, handled: false })
  }

  switch (event.event) {
    case 'order.paid':
    case 'payment.captured': {
      if (order.status === 'PAID') {
        return NextResponse.json({ ok: true, handled: true, note: 'already processed' })
      }
      if (order.status === 'FAILED') {
        console.warn(`[webhook] order ${orderId} paid after FAILED state — needs manual reconciliation`)
        return NextResponse.json({ ok: true, handled: false, note: 'conflict' })
      }
      await db.razorpayOrder.update({
        where: { id: order.id },
        data: {
          status: 'PAID',
          paymentId: event.payload?.payment?.entity?.id ?? null,
        },
      })
      await db.user.update({
        where: { id: order.userId },
        data: {
          plan: order.plan,
          planResetsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      })
      return NextResponse.json({ ok: true, handled: true })
    }
    case 'payment.failed': {
      if (order.status === 'CREATED') {
        await db.razorpayOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } })
        return NextResponse.json({ ok: true, handled: true })
      }
      return NextResponse.json({ ok: true, handled: true, note: 'already processed' })
    }
    default:
      return NextResponse.json({ ok: true, handled: false })
  }
}
