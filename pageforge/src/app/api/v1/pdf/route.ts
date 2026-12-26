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
    margin: parsed.data.options?.margin ?? '12mm',
    filename: parsed.data.options?.filename ?? 'pageforge',
  }

  if (!html && !url) {
    return apiError(422, 'missing_input', 'Provide either "html" (a string of HTML to render) or "url" (a public URL to convert).')
  }

  const filename = options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`

  return finishRender({
    endpoint: 'pdf',
    keyId: guard.key.id,
    userId: guard.key.userId,
    contentType: 'application/pdf',
    filename,
    render: () => renderPdf({ html, url, pageSize: options.pageSize, margin: options.margin, filename }),
  })
}
