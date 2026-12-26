import { NextRequest, NextResponse } from 'next/server'
import { pdfRequestSchema } from '@/lib/validation'
import { guardRenderRequest, finishRender, zodMessage, type PipelineResult } from '@/lib/render-pipeline'
import { renderPdf } from '@/lib/renderer'
import { apiError } from '@/lib/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  const guard: PipelineResult | NextResponse = await guardRenderRequest(req)
  if (guard instanceof NextResponse) return guard

  const parsed = pdfRequestSchema.safeParse(guard.body)
  if (!parsed.success) return apiError(422, 'bad_request', zodMessage(parsed.error))
  const { html, url } = parsed.data
  const options = {
    pageSize: parsed.data.options?.pageSize ?? ('A4' as const),
    width: parsed.data.options?.width,
    height: parsed.data.options?.height,
    orientation: parsed.data.options?.orientation ?? ('portrait' as const),
    margin: parsed.data.options?.margin ?? '12mm',
    filename: parsed.data.options?.filename ?? 'pageforge',
    displayHeaderFooter: parsed.data.options?.displayHeaderFooter,
    headerTemplate: parsed.data.options?.headerTemplate,
    footerTemplate: parsed.data.options?.footerTemplate,
    pageRanges: parsed.data.options?.pageRanges,
    scale: parsed.data.options?.scale,
  }

  const filename = options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`

  return finishRender({
    endpoint: 'pdf',
    keyId: guard.key.id,
    userId: guard.key.userId,
    contentType: 'application/pdf',
    filename,
    render: () =>
      renderPdf({
        html,
        url,
        pageSize: options.pageSize,
        widthMm: options.width,
        heightMm: options.height,
        orientation: options.orientation,
        margin: options.margin,
        filename,
        displayHeaderFooter: options.displayHeaderFooter,
        headerTemplate: options.headerTemplate,
        footerTemplate: options.footerTemplate,
        pageRanges: options.pageRanges,
        scale: options.scale,
      }),
  })
}
