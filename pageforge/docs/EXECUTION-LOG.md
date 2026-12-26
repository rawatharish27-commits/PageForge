# PageForge — Persistent Execution Log

Mission: transform PageForge into a secure, reliable, revenue-generating global SaaS business.
Rule: this file is updated after every work batch so execution can resume after context limits.

## Session 2026-12-26 — audit, P0 + P1 execution, verification (autonomous founder-CTO agent)

### Completed

**Phase 1 audit** (`docs/AUDIT.md`): full codebase review, live E2E execution, feature classification — 7 security defects, 6 billing defects, 8 product gaps, 4 external blockers identified.

**P0 batch (all implemented + verified):**
- P0-1 E2E script fixed (`.apiKey` extraction, `/documentation`); `/docs → /documentation` 308 redirect added.
- P0-2 `effectivePlan()` centralizes 30-day plan expiry — expired paid plans fall back to FREE everywhere (pipeline, quota, dashboard, /me, pricing). Verified: expired GROWTH account showed FREE limits.
- P0-3 Razorpay verify: CREATED-only gate, idempotent replay (PAID → no-op), FAILED terminal state, paymentId stored (schema + index added).
- P0-4 `AUTH_SECRET` fail-closed in production (unit-tested).
- P0-5 `demo-activate` gated by `DEMO_BILLING` — production default OFF; pricing UI hides demo buttons and shows honest "checkout being configured" note (verified in browser).
- P0-6 `/api/healthz` reduced to `{ok}` publicly; diagnostics (FS/DB/renderer) behind ADMIN_TOKEN (verified 401 without token).
- P0-7 Security headers (CSP, XFO DENY, XCTO nosniff, Referrer-Policy, Permissions-Policy) on every response. CSP allows `unsafe-eval` only in dev; Razorpay origins whitelisted.
- P0-8 `/api/admin/stats` rate limited (5/min/IP; verified 429).
- P0-9 Stage `start.sh`: persistent `AUTH_SECRET` (survives restarts), `COOKIE_SECURE=1`, demo billing unset.
- P0-10 Renderer auto-dismisses `alert()/confirm()/prompt`.

**SSRF hardening (found by the new test suite):** `http://[::ffff:7f00:1]` — hex-form IPv4-mapped IPv6 — bypassed the private-IP check. Fixed via `ipv4MappedToV4()` normalization (dotted AND hex forms); regression tests added.

**P1 batch:**
- P1-1 Plan-aware rate limits: FREE 10 / STARTER 20 / GROWTH 60 / SCALE 120 req/min, surfaced in error messages, `X-RateLimit-Limit` header, docs, pricing table, FAQ, plan cards.
- P1-2 Billing history in dashboard (real RazorpayOrder rows, INR formatting, status badges).
- P1-3 Admin console: verified revenue (INR from PAID orders → USD), paid/failed order counts, per-plan user distribution; placeholder revenue label removed.
- P1-4 Razorpay webhook endpoint: HMAC timing-safe verification over raw body, idempotent status transitions, handles order.paid/payment.captured/payment.failed; 503 when unconfigured.
- P1-5 `GET /api/v1/usage`: machine-readable quota + rate limit + 14-day daily series (Bearer auth, verified live).
- P1-6 PDF API options: custom `width`/`height` (mm, overrides pageSize), `orientation`, `displayHeaderFooter` + `headerTemplate`/`footerTemplate` (Chromium classes supported), `pageRanges`, `scale` — all validated (Zod) and verified live (100×50 mm landscape ticket PDF + header/footer PDF produced).
- P1-7 Vitest suite: 41 tests across plans/apikeys/ratelimit/ssrf/validation/auth — **all passing** (`bun run test`).
- P1-8 Load smoke (`scripts/load_pageforge.mjs`): 36 renders, 100% success, p50 996 ms, p95 1,107 ms, 11.3 renders/s, RSS 579 MB → `docs/PERF.md`. FREE-plan run confirmed rate limiter fires under load.
- P1-9 `docs/DEPLOY.md` (env guide, deploy steps, live-payment owner checklist, honest limitations).

**P2 (partial):**
- SDK examples section on docs page: Node + Python verified live (both produced real PDFs), PHP + Java marked as reference implementations.
- Financial model v2: `download/PageForge-Financial-Model-v2.xlsx` — 12-month horizon ×3 scenarios, founder-time economic cost, marketing/CAC, gross margin, LTV/LTV:CAC, break-even, taxes note; formula-driven, LibreOffice-recalculated, keeps original Opportunity Matrix/Sources/Review sheets. Key outputs (Realistic): 53 paying subs at M12, MRR $781, ARR run-rate $9.4k, gross margin 93%, break-even month 6, year-1 net economic profit −$1,379 (founder time included).
- Docs page: /v1/usage section, per-plan rate limit table, expanded PDF options, webhook docs.

**Frontend defect fixed (visual check caught it):** hero/docs code blocks rendered as empty skeletons. Root cause chain: (a) new CSP initially blocked React dev's required `eval()` — fixed by allowing `unsafe-eval` in dev only; (b) `useSyncExternalStore` server→client snapshot resync is unreliable under React 19/Next 16 (proved by A/B test with CSP stripped) — replaced with `useState` + `useEffect` mount pattern; code blocks now render server-side (SEO) and swap to the live origin after mount. **Verified in production: hydration, demo widget render (56 KB PDF in browser), origin swap, signup→dashboard→pricing journey.**

### Environment findings
- **Dev server (`bun run dev` / Turbopack) does not hydrate client components in this sandbox** (HMR websocket fails with ERR_INVALID_HTTP_RESPONSE; React event handlers never attach). Confirmed NOT caused by CSP (A/B tested with header stripped). All UI verification must run against the production standalone server: `bun run build && cp -r .next/static .next/standalone/.next/static && cp -r public .next/standalone/public && node .next/standalone/server.js`.
- Sandbox recycles wipe `pageforge/node_modules` + `/tmp/pf-seed.db`; restore with `bun install && bunx prisma generate && bunx prisma db push && node prisma/seed.mjs` (DB persists at `pageforge/data/pageforge.db`).

### Test evidence (latest, against production standalone)
- E2E chain: all steps green (public pages 200, /docs 308, signup 201, key 201, PDF 200 `%PDF-1.4`, 401 without key, screenshot 200 PNG, SSRF 422 ×2, healthz minimal + diagnostics 401, demo rate limit 429s, admin stats 200 with real fields).
- Unit: 41/41. TypeScript: clean. Production build: success (14/14 pages).
- Load: 36/36 @ 12 concurrent, p95 1.1 s.
- Browser journey: signup → dashboard → playground → pricing (demo gating correct) — all pass with zero console errors.

### Current task
- Session deliverables complete; awaiting owner decisions (below).

### Remaining issues / external blockers
- **Deploying the rebuilt stage to the live site requires owner approval** (`scripts/restage_pageforge.sh` ready; build artifacts fresh).
- Live Razorpay payments: owner KYC + keys + webhook secret required (order endpoint 503 by design; webhook 503 by design).
- Transactional email (verification/password reset) blocked on owner-provided provider.
- Legal/GST review by qualified CA flagged in docs; no fabricated assurances.
- Dev-mode hydration quirk documented above (production unaffected).
- PHP/Java SDK snippets are reference implementations (untested in runtime); npm/pip packages deferred (P2/P3).

### Next priorities
1. Owner approval → run `restage_pageforge.sh` to ship P0+P1 to the live stage; re-run E2E against the public URL.
2. Owner Razorpay onboarding → enable real checkout + webhook; verify in TEST mode first.
3. P2 continuation: 90-day marketing plan (`docs/MARKETING.md`), FAQ JSON-LD/OpenGraph, structured logging with request IDs.
4. Monitor first real signups; revisit PostgreSQL/Redis only when PERF.md trigger points are hit.
