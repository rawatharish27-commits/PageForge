import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { signupSchema } from '@/lib/validation'
import { signSession, setSessionCookie } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { rateLimit, clientIpFromRequest } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const rl = rateLimit(`signup:${clientIpFromRequest(req)}`, 10, 60_000)
  if (!rl.ok) return apiError(429, 'rate_limited', 'Too many signup attempts. Retry in a minute.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = signupSchema.safeParse(body)
  if (!parsed.success) {
    return apiError(422, 'bad_request', parsed.error.issues[0]?.message || 'Invalid signup data.')
  }
  const { email, password } = parsed.data

  const existing = await db.user.findUnique({ where: { email } })
  if (existing) {
    return apiError(409, 'email_exists', 'An account with this email already exists. Try logging in.')
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await db.user.create({
    data: { email, passwordHash },
    select: { id: true, email: true, plan: true, createdAt: true },
  })

  const token = await signSession(user.id)
  await setSessionCookie(token)

  return NextResponse.json({ user }, { status: 201 })
}
