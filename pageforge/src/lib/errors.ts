import { NextResponse } from 'next/server'

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

export function apiError(status: number, code: string, message: string, extraHeaders?: Record<string, string>): NextResponse<ApiErrorBody> {
  return NextResponse.json({ error: { code, message } }, { status, headers: extraHeaders })
}

/** Map thrown errors with `.status`/`.code` (quota, SSRF, render) to responses. */
export function errorResponse(err: unknown, fallbackMessage = 'render failed'): NextResponse {
  const anyErr = err as { status?: number; code?: string; message?: string }
  const status = typeof anyErr?.status === 'number' ? anyErr.status : 500
  const code = anyErr?.code || (status === 500 ? 'render_failed' : 'bad_request')
  const message =
    (anyErr?.message && status !== 500 ? anyErr.message : status === 500 ? fallbackMessage : anyErr?.message) ||
    fallbackMessage
  return apiError(status, code, message)
}
