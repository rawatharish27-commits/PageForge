import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { createKeySchema } from '@/lib/validation'
import { generateApiKey, hashApiKey, keyDisplayPrefix } from '@/lib/apikeys'
import { rateLimit } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  const keys = await db.apiKey.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, prefix: true, lastUsedAt: true, revokedAt: true, createdAt: true },
  })
  return NextResponse.json({ keys })
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  const rl = rateLimit(`create-key:${user.id}`, 10, 60_000)
  if (!rl.ok) return apiError(429, 'rate_limited', 'Too many key operations. Retry in a minute.')

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = createKeySchema.safeParse(body)
  if (!parsed.success) {
    return apiError(422, 'bad_request', parsed.error.issues[0]?.message || 'Invalid key name.')
  }

  const activeCount = await db.apiKey.count({ where: { userId: user.id, revokedAt: null } })
  if (activeCount >= 10) {
    return apiError(422, 'key_limit', 'You can have up to 10 active keys. Revoke one first.')
  }

  const rawKey = generateApiKey()
  const created = await db.apiKey.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      prefix: keyDisplayPrefix(rawKey),
      hash: hashApiKey(rawKey),
    },
    select: { id: true, name: true, prefix: true, createdAt: true },
  })

  // The full key is returned exactly once, right here. It is never stored raw.
  return NextResponse.json({ apiKey: rawKey, key: created }, { status: 201 })
}
