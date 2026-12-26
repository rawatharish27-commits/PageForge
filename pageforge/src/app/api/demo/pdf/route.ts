import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { rateLimit, clientIpFromRequest } from '@/lib/ratelimit'
import { apiError } from '@/lib/errors'
import { demoPdfSchema } from '@/lib/validation'
import { checkQuota, logUsage } from '@/lib/usage'
import { renderPdf, RenderError } from '@/lib/renderer'
import { MAX_BODY_BYTES, DEMO_RATE_LIMIT_PER_IP_PER_MIN } from '@/lib/plans'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Public demo endpoint for the landing-page widget.
 * Renders with the seeded shared demo key so visitors can try the product
 * without signing up. Strictly IP rate limited (5/min) and small inputs only.
 */
export async function POST(req: NextRequest) {
  const ip = clientIpFromRequest(req)
  const rl = rateLimit(`demo-ip:${ip}`, DEMO_RATE_LIMIT_PER_IP_PER_MIN, 60_000)
  if (!rl.ok) {
    return apiError(
      429,
      'rate_limited',
      `Demo limit reached (5 renders per minute). Sign up free for your own key, or retry in ${rl.retryAfterSec}s.`,
      { 'Retry-After': String(rl.retryAfterSec) },
    )
  }

  const raw = await req.text()
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return apiError(422, 'payload_too_large', 'Request body exceeds the 2 MB limit.')
  }

  let parsedBody: unknown
  try {
    parsedBody = JSON.parse(raw || '{}')
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  const parsed = demoPdfSchema.safeParse(parsedBody)
  if (!parsed.success) {
    return apiError(422, 'bad_request', 'html: a non-empty HTML string (max 200,000 chars) is required.')
  }

  // Shared demo key, seeded at first run (name acts as its stable identifier).
  const demoKey = await db.apiKey.findFirst({
    where: { name: 'shared-demo-key', revokedAt: null },
    select: { id: true, userId: true, prefix: true },
  })
  if (!demoKey) {
    return apiError(503, 'demo_unavailable', 'Demo is being initialized. Refresh and try again.')
  }

  const owner = await db.user.findUnique({ where: { id: demoKey.userId }, select: { id: true, plan: true } })
  if (!owner) return apiError(503, 'demo_unavailable', 'Demo is being initialized. Refresh and try again.')

  try {
    await checkQuota(owner.id, owner.plan)
  } catch (err) {
    const e = err as Error & { status?: number }
    return apiError(402, 'quota_exceeded', 'The shared demo quota is exhausted for this month. Create a free account to keep rendering.')
  }

  const started = Date.now()
  try {
    const { buffer, durationMs } = await renderPdf({
      html: parsed.data.html,
      pageSize: 'A4',
      orientation: 'portrait',
      margin: '12mm',
      filename: 'pageforge-demo.pdf',
    })
    await logUsage({
      userId: owner.id,
      apiKeyId: demoKey.id,
      endpoint: 'demo_pdf',
      status: 200,
      bytes: buffer.length,
      durationMs,
    })
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(buffer.length),
        'Content-Disposition': 'inline; filename="pageforge-demo.pdf"',
        'Cache-Control': 'no-store',
        'X-PageForge-Duration-Ms': String(durationMs),
      },
    })
  } catch (err) {
    const status = err instanceof RenderError && err.message.includes('timed out') ? 500 : 500
    await logUsage({ userId: owner.id, apiKeyId: demoKey.id, endpoint: 'demo_pdf', status, bytes: 0, durationMs: Date.now() - started })
    const message = err instanceof Error ? err.message : 'demo render failed'
    return apiError(500, 'render_failed', message)
  }
}
