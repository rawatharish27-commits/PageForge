import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

/**
 * Developer-habit redirect: /docs → /documentation (permanent 308 so search
 * engines consolidate to the canonical docs page).
 */
export async function GET(req: NextRequest) {
  const target = new URL('/documentation', req.url)
  return NextResponse.redirect(target, 308)
}
