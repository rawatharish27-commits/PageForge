import { NextRequest, NextResponse } from 'next/server'
import { screenshotRequestSchema } from '@/lib/validation'
import { guardRenderRequest, finishRender, zodMessage, type PipelineResult } from '@/lib/render-pipeline'
import { renderScreenshot } from '@/lib/renderer'
import { apiError } from '@/lib/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  const guard: PipelineResult | NextResponse = await guardRenderRequest(req)
  if (guard instanceof NextResponse) return guard

  const parsed = screenshotRequestSchema.safeParse(guard.body)
  if (!parsed.success) return apiError(422, 'bad_request', zodMessage(parsed.error))
  const { url } = parsed.data
  const options = {
    width: parsed.data.options?.width ?? 1280,
    height: parsed.data.options?.height ?? 720,
    format: parsed.data.options?.format ?? ('png' as const),
    fullPage: parsed.data.options?.fullPage ?? false,
    quality: parsed.data.options?.quality,
  }

  return finishRender({
    endpoint: 'screenshot',
    keyId: guard.key.id,
    userId: guard.key.userId,
    contentType: options.format === 'jpeg' ? 'image/jpeg' : 'image/png',
    filename: `screenshot.${options.format}`,
    render: () =>
      renderScreenshot({
        url,
        width: options.width,
        height: options.height,
        format: options.format,
        fullPage: options.fullPage,
        quality: options.quality,
      }),
  })
}
