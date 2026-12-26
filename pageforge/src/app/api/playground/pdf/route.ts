import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { apiError } from '@/lib/errors'
import { logUsage } from '@/lib/usage'
import { renderPdf } from '@/lib/renderer'
import { rateLimit } from '@/lib/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const bodySchema = z.object({
  html: z.string().min(1, 'HTML is required.').max(1_500_000),
  pageSize: z.enum(['A4', 'Letter']).default('A4'),
  filename: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._-]*$/, 'filename may contain letters, numbers, dot, dash, underscore only')
    .default('pageforge-playground'),
})

/**
 * Authenticated playground endpoint. Renders using the caller's first active
 * API key so usage is metered against their account exactly like real API calls.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return apiError(401, 'not_authenticated', 'You are not signed in.')

  const rl = rateLimit(`playground:${user.id}`, 10, 60_000)
  if (!rl.ok) return apiError(429, 'rate_limited', 'Rate limit exceeded (10 renders/min). Retry shortly.')

  const key = await db.apiKey.findFirst({
    where: { userId: user.id, revokedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  })
  if (!key) {
    return apiError(422, 'need_api_key', 'You need at least one active API key. Create one in the dashboard.')
  }

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }
  const parsed = bodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return apiError(422, 'bad_request', parsed.error.issues[0]?.message || 'Invalid input.')
  }

  const { html, pageSize, filename } = parsed.data
  const filenameSafe = filename.endsWith('.pdf') ? filename : `${filename}.pdf`

  try {
    const { buffer, durationMs } = await renderPdf({
      html,
      pageSize,
      orientation: 'portrait',
      margin: '12mm',
      filename: filenameSafe,
    })
    await logUsage({
      userId: user.id,
      apiKeyId: key.id,
      endpoint: 'pdf',
      status: 200,
      bytes: buffer.length,
      durationMs,
    })
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(buffer.length),
        'Content-Disposition': `attachment; filename="${filenameSafe}"`,
        'Cache-Control': 'no-store',
        'X-PageForge-Duration-Ms': String(durationMs),
      },
    })
  } catch (err) {
    await logUsage({ userId: user.id, apiKeyId: key.id, endpoint: 'pdf', status: 500, bytes: 0, durationMs: 0 })
    const message = err instanceof Error ? err.message : 'render failed'
    return apiError(500, 'render_failed', message)
  }
}
