// Seed script: creates the demo account and the shared demo key used by the
// landing-page widget. Run with: node prisma/seed.mjs
// (Credentials are documented for the owner only, never shown in public UI.)
import { PrismaClient } from '@prisma/client'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import bcrypt from 'bcryptjs'

function loadEnv() {
  try {
    const raw = readFileSync(new URL('../.env', import.meta.url), 'utf8')
    for (const line of raw.split('\n')) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
    }
  } catch {
    // .env optional when DATABASE_URL is provided by the environment
  }
}
loadEnv()

const prisma = new PrismaClient()

const DEMO_EMAIL = 'demo@pageforge.dev'
const DEMO_PASSWORD = 'demo1234'
// Fixed shared demo key consumed by POST /api/demo/pdf on behalf of the demo user.
// Format: pf_live_ + exactly 32 chars, same as generated keys.
const DEMO_SHARED_KEY = 'pf_live_demo0000shared0000key0000ff010000'
const DEMO_PERSONAL_KEY = 'pf_live_demo0000owner0000key0000ff020000'

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash },
    create: { email: DEMO_EMAIL, passwordHash, plan: 'FREE' },
  })

  // Recreate the two fixed demo keys deterministically.
  await prisma.apiKey.deleteMany({
    where: { userId: user.id, name: { in: ['shared-demo-key', 'Demo personal key'] } },
  })
  await prisma.apiKey.create({
    data: {
      userId: user.id,
      name: 'shared-demo-key',
      prefix: DEMO_SHARED_KEY.slice(0, 12),
      hash: sha256(DEMO_SHARED_KEY),
    },
  })
  await prisma.apiKey.create({
    data: {
      userId: user.id,
      name: 'Demo personal key',
      prefix: DEMO_PERSONAL_KEY.slice(0, 12),
      hash: sha256(DEMO_PERSONAL_KEY),
    },
  })

  console.log('Seed complete: demo user + shared demo key ready.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
