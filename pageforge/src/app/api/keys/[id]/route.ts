import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  const { id } = await params
  const key = await db.apiKey.findUnique({ where: { id } })
  if (!key || key.userId !== user.id) {
    return apiError(404, 'key_not_found', 'API key not found.')
  }
  if (key.revokedAt) {
    return NextResponse.json({ key: { id: key.id, revokedAt: key.revokedAt } })
  }

  const updated = await db.apiKey.update({
    where: { id: key.id },
    data: { revokedAt: new Date() },
    select: { id: true, revokedAt: true },
  })
  return NextResponse.json({ key: updated })
}
