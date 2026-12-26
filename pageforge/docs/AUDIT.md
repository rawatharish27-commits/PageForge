# PageForge — Complete Project Audit (Phase 1)

Date: 2026-12-26 · Auditor: autonomous founder-CTO agent · Commit base: `feba487`
Scope: full `pageforge/` workspace — code, schema, scripts, deployment stage, runtime behavior.

## 1. System snapshot

| Layer | Technology | State |
|---|---|---|
| Framework | Next.js 16 (App Router, standalone output, Turbopack) | Healthy |
| DB | SQLite via Prisma 6 (`data/pageforge.db`) | Healthy, no migrations dir (db push) |
| Auth | JWT (jose HS256) in HttpOnly SameSite=Lax cookie | Working, 2 defects (§3.2) |
| API keys | SHA-256 hashed, prefix-only display, revoke | Working, verified |
| Rendering | Playwright Chromium (shared browser, per-request context) | Working, verified |
| Billing | Razorpay orders (one-time) + demo-activate fallback | Partially working |
| UI | Tailwind 4 + shadcn/radix, 10 pages, 16 components | Professional, coherent |
| Deploy | ZCode stage (`pageforge-api-iff9.zai-ai.site`) via `scripts/restage_pageforge.sh` | Working |
| Tests | `scripts/verify_pageforge.sh` (curl E2E) only | Defective (§3.1), no unit tests |

Models: `User` (plan + planResetsAt), `ApiKey`, `UsageEvent` (metering), `RazorpayOrder`.

## 2. Working and verified (executed, not assumed)

Verified live on 2026-12-26 (dev server, seeded SQLite):

1. Signup → 201, session cookie set; login/logout/me work.
2. API key create (201, raw shown once), list, revoke — 10-active-key cap enforced.
3. `POST /api/v1/pdf` `{html}` → real `application/pdf` (`%PDF-1.4`, Chromium/Skia producer).
4. `POST /api/v1/screenshot` `https://example.com` → real 1024×768 PNG (72 KB).
5. SSRF guard blocks `http://127.0.0.1:3000/admin` and `http://169.254.169.254/...` (422, correct error body).
6. Demo endpoint: renders PDF without signup; IP rate limit trips 429 on 6th call/min.
7. `GET /api/admin/stats` with `ADMIN_TOKEN` → 200; without → 401; timing-safe compare.
8. Public pages `/`, `/pricing`, `/login`, `/signup`, `/privacy`, `/terms` → 200.
9. Body-size cap (2 MB), render timeout (30 s +15 s hard cap), Zod validation on every route — code-verified.
10. Quota metering per calendar month counts `status < 400` events — code-verified.
11. Seed script idempotent (demo user + shared demo key) — executed successfully.

## 3. Defects found (implemented but defective)

### 3.1 Test chain (false negatives)
- **V-1** `verify_pageforge.sh` extracts `.key` (the key *record object*) instead of `.apiKey` (raw key) → broken Bearer header → steps 4/6 report 400 although the API works. Test bug, not app bug. **Fix: P0.**
- **V-2** Script expects `/docs`; app uses `/documentation` everywhere → false 404. **Fix: P0 (script + add `/docs` redirect).**

### 3.2 Security
- **S-1** `AUTH_SECRET` silently falls back to a public dev constant → forgeable sessions if unset in production. Must fail closed. **P0.**
- **S-2** `demo-activate` lets any signed-in user switch to any paid plan, unconditionally, forever. Unacceptable in production. Must be demo-mode gated and hidden in UI. **P0.**
- **S-3** `/api/healthz` publicly exposes deployment filesystem layout (paths, module listings, DB error strings). Info disclosure. **P0.**
- **S-4** No security headers anywhere (no middleware, no `headers()` config): missing CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, HSTS-at-proxy note. **P0.**
- **S-5** `/api/admin/stats` has no rate limit → ADMIN_TOKEN brute force possible. **P0.**
- **S-6** Stage `start.sh` never sets `COOKIE_SECURE=1` → session cookie not marked Secure on the HTTPS preview site. **P0 (deploy config).**
- **S-7** Razorpay verify: no idempotency (repeat verify re-extends `planResetsAt`), no `CREATED`-status gate, no payment-id dedupe. **P0 (billing safety).**
- **S-8** Renderer: pages calling `alert()/confirm()` can wedge a context until timeout (no dialog auto-dismiss). **P1.**
- **S-9** `clientIpFromRequest` trusts `X-Forwarded-For`; Caddy overwrites it correctly today (`header_up X-Forwarded-For {remote_host}`), but direct port-3000 access bypasses the gateway. Residual risk accepted & documented; not exploitable on the stage (only gateway-exposed).

### 3.3 Billing correctness
- **B-1** `planResetsAt` is never enforced anywhere: an expired paid plan keeps its quota indefinitely. **P0.**
- **B-2** Billing period semantics inconsistent: plan activates for 30 days, but quota resets on calendar month. Document + align UI copy. **P1 (design decision: keep calendar-month quotas, document 30-day plan window).**
- **B-3** No webhook endpoint → abandoned checkouts and async payment events never reconciled. **P1.**
- **B-4** `admin/stats` revenue hardcoded `0` instead of derived from `PAID` orders; no per-plan distribution. **P1.**
- **B-5** No billing history surface for customers (orders exist in DB, invisible in dashboard). **P1.**
- **B-6** Flat 10 req/min rate limit for all plans while GROWTH/SCALE marketing copy promises higher limits. **P1 (plan-aware limits).**

### 3.4 Product gaps (missing features)
- **M-1** PDF API lacks custom page dimensions, orientation, headers/footers (mission Phase 3 list). **P1.**
- **M-2** No `GET /api/v1/usage` machine-readable quota endpoint for API consumers. **P1.**
- **M-3** No SDK examples beyond curl (Node/Python/PHP/Java). **P2.**
- **M-4** No automated tests beyond the curl chain (no unit/integration suite). **P1.**
- **M-5** No structured request logging / request IDs. **P2.**
- **M-6** No email provider → no email verification, no password reset. **Known limitation (blocked by external credentials).**
- **M-7** Batch generation, scheduled captures, webhooks for customers — **P3 (deliberately deferred).**
- **M-8** PostgreSQL migration, Redis rate limiting, object storage — **deferred until load requires (mission: no premature infrastructure).**

### 3.5 Requires external credentials / approval (owner gates)
| Item | Blocker | Current behavior |
|---|---|---|
| Live Razorpay payments | RAZORPAY_KEY_ID/SECRET + KYC (owner) | Order endpoint 503s; demo-activate is the only plan switch (P0 will gate it) |
| Production deployment | Owner approval | Stage site live; restage script owned by agent |
| Transactional email | SMTP/provider creds | No email features shipped |
| GST/CA review of pricing & invoices | Qualified CA | Legal pages are generic, no fabricated assurances |

## 4. Architecture assessment

- **Good, keep:** shared render-pipeline guard (auth→rate-limit→size→validate→quota→render→log), hashed API keys, SSRF guard with per-request route interception, per-request browser contexts with relaunch-on-crash, single-plan source of truth in `plans.ts`, consistent `{error:{code,message}}` responses.
- **Debt, tolerable:** in-memory rate limiter (single-instance only), SQLite single-writer (fine at current scale), no request IDs, `seed.mjs` loads `.env` manually.
- **Wrong, fix:** effective-plan resolution scattered (only `plan` string used, `planResetsAt` ignored) — centralize in one helper used everywhere.
- **Performance:** render is CPU-bound in-process; concurrent renders OK for tens of users, queue/worker separation deferred (M-8) with measured evidence required first.

## 5. Feature classification summary

| Class | Items |
|---|---|
| Working & verified | §2 list (11 items) |
| Implemented but defective | V-1, V-2, S-1…S-7, B-1, B-4, B-6 |
| Partially implemented | Billing lifecycle (orders without webhook/history/expiry), admin console (no revenue/per-plan data) |
| Missing | §3.4 list |
| Blocked externally | §3.5 list |
