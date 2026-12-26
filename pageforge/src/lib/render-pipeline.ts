import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyBearerKey } from '@/lib/apikeys'
import { rateLimit } from '@/lib/ratelimit'
import { apiError } from '@/lib/errors'
import { checkQuota, logUsage, type UsageEndpoint } from '@/lib/usage'
import { MAX_BODY_BYTES, PLAN_RATE_LIMITS, effectivePlan, getPlan } from '@/lib/plans'

/**
 * Shared pipeline for POST /api/v1/pdf and POST /api/v1/screenshot:
 * auth → rate limit → body size → parse+validate → quota → render → log → respond.
 */

export interface PipelineResult {
  key: { id: string; userId: string; prefix: string }
  body: unknown
  plan: string
}

export async function guardRenderRequest(req: Request): Promise<PipelineResult | NextResponse> {
  // 1. API key auth
  const key = await verifyBearerKey(req.headers.get('authorization'))
  if (!key) {
    return apiError(401, 'invalid_api_key', 'Missing or invalid API key. Send "Authorization: Bearer pf_live_...".')
  }

  // The key owner's plan drives both the rate limit and the quota. Fetch it
  // before rate limiting so limits match the plan the caller actually holds.
  const owner = await db.user.findUnique({
    where: { id: key.userId },
    select: { id: true, plan: true, planResetsAt: true },
  })
  if (!owner) {
    return apiError(401, 'invalid_api_key', 'This API key no longer belongs to an active account.')
  }
  const plan0 = owner.plan
  const plan0ResetsAt = owner.planResetsAt


  // 2. Per-key rate limit, by plan (FREE 10 / STARTER 20 / GROWTH 60 / SCALE 120 req/min)
  const planForLimit = getPlan(effectivePlan(plan0, plan0ResetsAt))
  const limit = PLAN_RATE_LIMITS[planForLimit.id]
  const rl = rateLimit(`key:${key.id}`, limit, 60_000)
  if (!rl.ok) {
    return apiError(
      429,
      'rate_limited',
      `Rate limit exceeded: max ${limit} requests per minute on the ${planForLimit.name} plan. Retry in ${rl.retryAfterSec}s.`,
      { 'Retry-After': String(rl.retryAfterSec), 'X-RateLimit-Remaining': '0', 'X-RateLimit-Limit': String(limit) },
    )
  }

  // 3. Body size (≤ 2 MB)
  const raw = await req.text()
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return apiError(422, 'payload_too_large', 'Request body exceeds the 2 MB limit.')
  }

  // 4. Monthly quota by plan (paid plans expire; expired plans are FREE)
  const plan = effectivePlan(owner.plan, owner.planResetsAt)
  try {
    await checkQuota(owner.id, plan)
  } catch (err) {
    const e = err as Error & { status?: number }
    return apiError(402, 'quota_exceeded', e.message)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw || '{}')
  } catch {
    return apiError(422, 'invalid_json', 'Request body must be valid JSON.')
  }

  return { key, body: parsed, plan }
}

export function zodMessage(err: unknown): string {
  const z = err as { issues?: { path: (string | number | symbol)[]; message: string }[] }
  if (Array.isArray(z?.issues) && z.issues.length > 0) {
    const first = z.issues[0]
    const path = first.path.filter((p) => p !== 'options').join('.') || 'body'
    return `${path}: ${first.message}`
  }
  return 'Invalid request body.'
}

export async function finishRender(opts: {
  endpoint: UsageEndpoint
  keyId: string
  userId: string
  render: () => Promise<{ buffer: Buffer; durationMs: number }>
  contentType: string
  filename: string
}): Promise<NextResponse> {
  try {
    const { buffer, durationMs } = await opts.render()
    await logUsage({
      userId: opts.userId,
      apiKeyId: opts.keyId,
      endpoint: opts.endpoint,
      status: 200,
      bytes: buffer.length,
      durationMs,
    })
    const disposition = `inline; filename="${opts.filename}"`
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': opts.contentType,
        'Content-Length': String(buffer.length),
        'Content-Disposition': disposition,
        'Cache-Control': 'no-store',
        'X-PageForge-Duration-Ms': String(durationMs),
      },
    })
  } catch (err) {
    const anyErr = err as { status?: number; code?: string; message?: string }
    const status = typeof anyErr?.status === 'number' ? anyErr.status : 500
    await logUsage({
      userId: opts.userId,
      apiKeyId: opts.keyId,
      endpoint: opts.endpoint,
      status,
      bytes: 0,
      durationMs: 0,
    })
    const code = anyErr?.code || (status === 500 ? 'render_failed' : 'bad_request')
    const message = anyErr?.message || 'render failed'
    return apiError(status, code, message)
  }
}
