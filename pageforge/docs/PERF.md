# PageForge — Performance & Load Test Evidence

Date: 2026-12-26 · Environment: local sandbox dev server (Next.js dev, single node process, Chromium in-process), SQLite on local disk. **Numbers are environment-relative — re-run on the production stage before quoting them to customers.**

## Method

`scripts/load_pageforge.mjs`: fresh account upgraded to SCALE (120 req/min so the rate limiter does not dominate), 3 rounds × 12 concurrent `POST /api/v1/pdf` requests with a small HTML invoice document, measuring wall-clock latency per request plus server RSS via admin diagnostics.

## Results (36 requests, 12 concurrent)

| Metric | Value |
|---|---|
| Success rate | 100% (36/36, all HTTP 200) |
| Latency min | 776 ms |
| Latency p50 | 996 ms |
| Latency p95 | 1,107 ms |
| Latency p99 | 1,112 ms |
| Throughput | 11.33 successful renders/sec |
| Wall clock | 3,176 ms for 36 renders |
| Server RSS after test | 579 MB |

## Rate-limit behavior (separate run, FREE plan = 10 req/min)

12 concurrent on a FREE account: first 10 renders → 200, remaining 2 → 429 with `Retry-After`. Confirms plan-aware limits fire under load rather than degrading service quality silently.

## Interpretation & next steps

- p95 ≈ 1.1 s per render at 12 concurrent in a single process matches the "renders in ~1 second" landing-page claim for simple documents.
- The current design renders in-process with a shared Chromium — headroom on this hardware is roughly 10–12 concurrent renders before queueing latency grows.
- **Trigger points for the deferred infrastructure (PLAN.md M-8):** if sustained p95 exceeds 3 s, or 429-on-quota becomes common for paid plans, introduce (1) a render queue with separate workers, (2) Redis-backed rate limiting, (3) PostgreSQL. Do not add before evidence.
- Re-run before launch on the stage with production build: `node scripts/load_pageforge.mjs https://pageforge-api-iff9.zai-ai.site 12 3`.
