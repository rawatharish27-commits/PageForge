import { NextResponse } from 'next/server'
import { existsSync, readdirSync, statSync } from 'fs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Temporary diagnostics endpoint for deployment debugging. Lists deployment
// filesystem truth; exposes no secrets or user data.
export async function GET() {
  const info: Record<string, unknown> = {
    node: process.version,
    cwd: process.cwd(),
  }
  const p = '/app/node_modules/@prisma/client'
  try {
    info.prismaClientDirExists = existsSync(p)
    if (existsSync(p)) {
      info.prismaClientContents = readdirSync(p).slice(0, 30)
      const st = statSync(p)
      info.isSymlink = st.isSymbolicLink()
    }
    info.runtimeLibraryExists = existsSync('/app/node_modules/@prisma/client/runtime/library.js')
    const prismaDir = '/app/node_modules/@prisma'
    if (existsSync(prismaDir)) info.prismaDirContents = readdirSync(prismaDir).slice(0, 30)
    const dotPrisma = '/app/node_modules/.prisma/client'
    if (existsSync(dotPrisma)) info.dotPrismaContents = readdirSync(dotPrisma).slice(0, 30)
  } catch (err) {
    info.fsError = err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300)
  }
  try {
    const mod = await import('@/lib/db')
    await mod.db.user.count()
    info.dbQuery = 'ok'
  } catch (err) {
    info.dbQuery = 'failed'
    info.dbError = err instanceof Error ? err.message.slice(0, 250) : String(err).slice(0, 250)
  }
  return NextResponse.json(info)
}
