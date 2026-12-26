import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { db } from '@/lib/db'

export const SESSION_COOKIE = 'pf_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

const DEV_FALLBACK_SECRET = 'pageforge-dev-fallback-secret-change-me'

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET
  if (!secret || secret === DEV_FALLBACK_SECRET) {
    // Fail closed: a publicly-known secret in production would allow anyone to
    // forge session cookies. Production deployments must set AUTH_SECRET.
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET must be set to a strong random value in production.')
    }
    return new TextEncoder().encode(DEV_FALLBACK_SECRET)
  }
  return new TextEncoder().encode(secret)
}

export async function signSession(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer('pageforge')
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret())
}

export async function verifySession(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), { issuer: 'pageforge' })
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

/** Set the HttpOnly session cookie on a route-handler response. */
export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies()
  store.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1',
    path: '/',
    maxAge: 0,
  })
}

export interface SessionUser {
  id: string
  email: string
  plan: string
  planResetsAt: Date | null
  createdAt: Date
}

/** Resolve the current session user from cookies, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null
  const userId = await verifySession(token)
  if (!userId) return null
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, plan: true, planResetsAt: true, createdAt: true },
  })
  return user
}
