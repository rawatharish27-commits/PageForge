import { createHash, randomBytes } from 'crypto'
import { db } from '@/lib/db'

export const KEY_PREFIX = 'pf_live_'

/** Generate a fresh API key. Format: pf_live_<32 hex chars>. */
export function generateApiKey(): string {
  return KEY_PREFIX + randomBytes(16).toString('hex')
}

/** API keys are stored only as sha256 hashes. */
export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

/** Display prefix: first 12 characters (e.g. "pf_live_9f3a"). */
export function keyDisplayPrefix(key: string): string {
  return key.slice(0, 12)
}

export interface AuthedKey {
  id: string
  userId: string
  name: string
  prefix: string
}

/**
 * Verify an `Authorization: Bearer <key>` header against the database.
 * Returns the key record, or null when missing/invalid/revoked.
 */
export async function verifyBearerKey(authHeader: string | null): Promise<AuthedKey | null> {
  if (!authHeader) return null
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim())
  if (!match) return null
  const raw = match[1].trim()
  if (!raw.startsWith(KEY_PREFIX) || raw.length !== KEY_PREFIX.length + 32) return null

  const hash = hashApiKey(raw)
  const record = await db.apiKey.findUnique({
    where: { hash },
    select: { id: true, userId: true, name: true, prefix: true, revokedAt: true },
  })
  if (!record || record.revokedAt) return null

  // Fire-and-forget lastUsedAt update.
  void db.apiKey.update({ where: { id: record.id }, data: { lastUsedAt: new Date() } }).catch(() => {})

  return { id: record.id, userId: record.userId, name: record.name, prefix: record.prefix }
}

export function bearerFromRequest(req: Request): string | null {
  return req.headers.get('authorization')
}
