import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { razorpayOrderSchema } from '@/lib/validation'
import { PLANS } from '@/lib/plans'
import { rateLimit } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** USD -> INR used for Razorpay orders (Razorpay accounts settle in INR). */
const INR_PER_USD = 83

/**
 * Create a Razorpay Order for the chosen plan (TEST mode).
 * Requires RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET. Those belong to the product
 * owner and are intentionally not present in this sandbox, so the endpoint
 * answers 503 until the owner completes Razorpay KYC and approval.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'Sign in to purchase a plan.')

  const rl = rateLimit(`rzp-order:${user.id}`, 5, 60_000)
  if (!rl.ok) return apiError(429, 'rate_limited', 'Too many checkout attempts. Retry in a minute.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = razorpayOrderSchema.safeParse(body)
  if (!parsed.success) {
    return apiError(422, 'bad_request', 'plan must be one of STARTER, GROWTH, SCALE.')
  }

  const keyId = process.env.RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keyId || !keySecret) {
    return apiError(
      503,
      'razorpay_not_configured',
      'Razorpay is not configured on this deployment (owner approval + KYC pending). Use the "Activate (demo)" button to switch plans for testing.',
    )
  }

  const plan = PLANS[parsed.data.plan]
  const amountInPaise = Math.round(plan.priceMonthly * INR_PER_USD * 100)

  let razorpayOrder: { id: string }
  try {
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `pf_${user.id.slice(0, 12)}_${Date.now()}`,
        notes: { plan: plan.id, userId: user.id },
      }),
    })
    if (!res.ok) {
      const text = await res.text()
      return apiError(502, 'razorpay_error', `Razorpay order creation failed (${res.status}). ${text.slice(0, 200)}`)
    }
    razorpayOrder = (await res.json()) as { id: string }
  } catch {
    return apiError(502, 'razorpay_error', 'Could not reach Razorpay. Try again.')
  }

  await db.razorpayOrder.create({
    data: {
      userId: user.id,
      orderId: razorpayOrder.id,
      amount: amountInPaise,
      plan: plan.id,
      status: 'CREATED',
    },
  })

  return NextResponse.json({
    orderId: razorpayOrder.id,
    amount: amountInPaise,
    currency: 'INR',
    keyId, // public key id, used by checkout.js on the client
    plan: plan.id,
  })
}
