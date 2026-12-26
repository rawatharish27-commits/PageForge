# PageForge — Prioritized Implementation Plan

Derived from `AUDIT.md`. Execution order strictly P0 → P1 → P2 → P3. Each item is independently testable; the E2E chain (`scripts/verify_pageforge.sh`) must pass after every batch.

## P0 — Critical (integrity, security, billing safety)

| ID | Task | Files |
|---|---|---|
| P0-1 | Fix E2E script: extract `.apiKey`, use `/documentation`; add `/docs → /documentation` redirect route | `scripts/verify_pageforge.sh`, new `src/app/docs/route.ts` |
| P0-2 | Central effective-plan resolution honoring `planResetsAt` expiry (expired → FREE) used by quota, render pipeline, dashboard, pricing, demo-activate | `src/lib/plans.ts` (+`effectivePlanFrom`), `src/lib/usage.ts`, `src/app/api/auth/me/route.ts`, `dashboard/page.tsx` |
| P0-3 | Razorpay verify hardening: only `CREATED` orders verifiable; idempotent replay (PAID → ok, no side effects); store paymentId on order | `src/app/api/billing/razorpay/verify/route.ts` |
| P0-4 | AUTH_SECRET fail-closed in production (no silent dev fallback) | `src/lib/auth.ts` |
| P0-5 | Gate `demo-activate` behind `DEMO_BILLING=1` (default off in production); pricing UI hides demo buttons when disabled | `demo-activate/route.ts`, `pricing-cards.tsx`, `pricing/page.tsx` |
| P0-6 | Lock `/api/healthz` behind ADMIN_TOKEN; move FS diagnostics there; public payload = `{ok:true}` only | `healthz/route.ts` |
| P0-7 | Security headers via `next.config.ts` `headers()`: CSP, X-Content-Type-Options, Referrer-Policy, X-Frame-Options, Permissions-Policy | `next.config.ts` |
| P0-8 | Rate-limit `/api/admin/stats` (5/min per IP) | `admin/stats/route.ts` |
| P0-9 | `COOKIE_SECURE=1` in stage `start.sh` template | `scripts/restage_pageforge.sh` |
| P0-10 | Renderer: auto-dismiss dialogs (`page.on('dialog')`) | `src/lib/renderer.ts` |

## P1 — Commercial launch readiness

| ID | Task |
|---|---|
| P1-1 | Plan-aware rate limits (FREE 10 / STARTER 20 / GROWTH 60 / SCALE 120 req/min) + docs copy sync |
| P1-2 | Billing history in dashboard (RazorpayOrder table, real data only) |
| P1-3 | Admin console: revenue from PAID orders (INR→USD configurable), per-plan user distribution, payment-failure count |
| P1-4 | Razorpay webhook endpoint: signature verify (timing-safe), idempotent event processing (order.paid → activate), documented |
| P1-5 | `GET /api/v1/usage` — API-key authed quota + last-14-day usage (machine readable) |
| P1-6 | PDF API options: custom page dimensions (`width`/`height` mm), orientation, header/footer templates — schema + renderer + docs |
| P1-7 | Automated test suite (vitest): auth, keys, quota, plans, validation, SSRF unit tests + integration tests against running server |
| P1-8 | Load smoke test: 20 concurrent renders ×3 rounds; record p50/p95, success rate, memory → `docs/PERF.md` |
| P1-9 | Docs: env var guide, deployment guide, known limitations (`docs/DEPLOY.md`), rate-limit table, error-code table sync |

## P2 — Growth

| ID | Task |
|---|---|
| P2-1 | SDK examples (Node, Python, PHP, Java) — runnable, tested against local server, embedded in docs page |
| P2-2 | SEO: FAQ JSON-LD, OpenGraph tags, canonical audit, comparison/use-case content sections |
| P2-3 | Structured logging with request IDs for render pipeline |
| P2-4 | Financial model recalculation (3 scenarios, editable assumptions) → updated `download/opportunity-scoring-and-financial-model.xlsx` |
| P2-5 | 90-day marketing plan with KPIs → `docs/MARKETING.md` |

## P3 — Expansion (deferred, dependencies first)

Template marketplace, white-label, team accounts, enterprise plans, batch API, scheduled rendering, customer webhooks, storage/download links — prioritized on real customer demand evidence only.

## Explicit non-goals (mission discipline)

- No PostgreSQL / Redis / queue workers until measured load demands it.
- No live payments activation without owner approval + Razorpay KYC.
- No fabricated metrics, testimonials, or reviews anywhere.
- No spending, publishing, or emailing real customers without explicit owner approval.
