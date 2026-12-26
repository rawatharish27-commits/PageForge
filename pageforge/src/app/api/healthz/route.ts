import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { db } from '@/lib/db'
import { isRendererAvailable } from '@/lib/renderer'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function adminTokenFrom(req: Request): string | null {
  return req.headers.get('x-admin-token') ?? new URL(req.url).searchParams.get('token')
}

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Public payload is a minimal liveness signal only — it discloses nothing about
 * the deployment. Detailed diagnostics (filesystem layout, DB errors, renderer
 * state) require the ADMIN_TOKEN, sent via `?diagnostics=1` + header.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const diagnostics = url.searchParams.get('diagnostics') === '1'

  if (!diagnostics) {
    return NextResponse.json({ ok: true, service: 'pageforge', time: new Date().toISOString() })
  }

  const expected = process.env.ADMIN_TOKEN
  const provided = adminTokenFrom(req)
  if (!expected || !provided || !tokenMatches(provided, expected)) {
    return NextResponse.json({ error: { code: 'invalid_admin_token', message: 'Admin token required for diagnostics.' } }, { status: 401 })
  }

  const info: Record<string, unknown> = {
    node: process.version,
    cwd: process.cwd(),
    uptimeSec: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
  }
  try {
    await db.user.count()
    info.dbQuery = 'ok'
  } catch (err) {
    info.dbQuery = 'failed'
    info.dbError = err instanceof Error ? err.message.slice(0, 250) : String(err).slice(0, 250)
  }
  info.rendererAvailable = await isRendererAvailable()
  return NextResponse.json(info)
}
