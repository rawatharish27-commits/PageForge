#!/usr/bin/env node
/**
 * PageForge load smoke test.
 * Creates a fresh account + API key, then fires concurrent PDF renders and
 * reports p50/p95 latency, success rate, throughput and server RSS.
 *
 * Usage: node scripts/load_pageforge.mjs [base] [concurrency] [rounds]
 * Defaults: http://127.0.0.1:3000  12  3
 */
import { writeFileSync } from 'node:fs'

const BASE = process.argv[2] || 'http://127.0.0.1:3000'
const CONCURRENCY = Number(process.argv[3] || 12)
const ROUNDS = Number(process.argv[4] || 3)
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'pf_admin_local_token'

async function jpost(path, body, headers = {}) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: await res.json().catch(() => ({})), res }
}

const email = `load${Date.now()}@test.dev`
const signup = await jpost('/api/auth/signup', { email, password: 'LoadTest123!' })
if (signup.status !== 201) {
  console.error('signup failed', signup.status, signup.json)
  process.exit(1)
}
const cookie = signup.res.headers.get('set-cookie').split(';')[0]
// Run the load on a SCALE account (120 req/min) so the per-plan rate limiter
// doesn't dominate the render-load measurements.
const activate = await jpost('/api/billing/demo-activate', { plan: 'SCALE' }, { Cookie: cookie })
if (activate.status !== 200) {
  console.error('plan activation failed (demo billing disabled?)', activate.status)
  process.exit(1)
}
const keyRes = await jpost('/api/keys', { name: 'load-test' }, { Cookie: cookie })
if (keyRes.status !== 201) {
  console.error('key creation failed', keyRes.status)
  process.exit(1)
}
const key = keyRes.json.apiKey
console.log(`account ready: ${email}`)

const HTML = `<!doctype html><html><body><h1>Load test invoice</h1><p>Row ${'x'.repeat(200)}</p></body></html>`

async function renderOnce() {
  const started = performance.now()
  const res = await fetch(BASE + '/api/v1/pdf', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ html: HTML, options: { pageSize: 'A4', margin: '10mm' } }),
  })
  const ms = performance.now() - started
  const ok = res.status === 200
  if (ok) await res.arrayBuffer()
  else await res.text().catch(() => {})
  return { ms, ok, status: res.status }
}

const results = []
const startedAt = performance.now()
for (let round = 1; round <= ROUNDS; round++) {
  const batch = Array.from({ length: CONCURRENCY }, () => renderOnce())
  const roundResults = await Promise.all(batch)
  results.push(...roundResults)
  const okCount = roundResults.filter((r) => r.ok).length
  console.log(`round ${round}/${ROUNDS}: ${okCount}/${CONCURRENCY} ok`)
}
const totalMs = performance.now() - startedAt

results.sort((a, b) => a.ms - b.ms)
const pct = (p) => results[Math.min(results.length - 1, Math.floor((p / 100) * results.length))].ms
const okCount = results.filter((r) => r.ok).length
const statuses = {}
for (const r of results) statuses[r.status] = (statuses[r.status] || 0) + 1

let rssMb = null
try {
  const diag = await fetch(`${BASE}/api/healthz?diagnostics=1`, { headers: { 'x-admin-token': ADMIN_TOKEN } })
  if (diag.ok) rssMb = (await diag.json()).memoryMb ?? null
} catch {}

const report = {
  base: BASE,
  timestamp: new Date().toISOString(),
  concurrency: CONCURRENCY,
  rounds: ROUNDS,
  totalRequests: results.length,
  successRate: `${((okCount / results.length) * 100).toFixed(1)}%`,
  statuses,
  latencyMs: {
    min: Math.round(results[0].ms),
    p50: Math.round(pct(50)),
    p95: Math.round(pct(95)),
    p99: Math.round(pct(99)),
    max: Math.round(results[results.length - 1].ms),
  },
  wallClockMs: Math.round(totalMs),
  throughputRps: ((okCount / totalMs) * 1000).toFixed(2),
  serverRssMb: rssMb,
}

console.log('\n=== LOAD SMOKE RESULTS ===')
console.log(JSON.stringify(report, null, 2))
writeFileSync('/tmp/pf_load_results.json', JSON.stringify(report, null, 2))
console.log('saved /tmp/pf_load_results.json')
