import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { loginSchema } from '@/lib/validation'
import { signSession, setSessionCookie } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { rateLimit, clientIpFromRequest } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const rl = rateLimit(`login:${clientIpFromRequest(req)}`, 10, 60_000)
  if (!rl.ok) return apiError(429, 'rate_limited', 'Too many login attempts. Retry in a minute.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return apiError(422, 'bad_request', parsed.error.issues[0]?.message || 'Invalid login data.')
  }
  const { email, password } = parsed.data

  const user = await db.user.findUnique({ where: { email } })
  if (!user) {
    return apiError(401, 'invalid_credentials', 'Incorrect email or password.')
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    return apiError(401, 'invalid_credentials', 'Incorrect email or password.')
  }

  const token = await signSession(user.id)
  await setSessionCookie(token)

  return NextResponse.json({
    user: { id: user.id, email: user.email, plan: user.plan, createdAt: user.createdAt },
  })
}
