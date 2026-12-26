# PageForge — Deployment & Environment Guide

## 1. Environment variables

| Variable | Required | Purpose | Owner gate |
|---|---|---|---|
| `DATABASE_URL` | Yes | SQLite file URL (`file:/app/data/pageforge.db`). PostgreSQL when load demands (see PLAN.md). | No |
| `AUTH_SECRET` | **Yes in production** | HS256 session signing key. App refuses to boot auth in production without it (fail-closed). Generate: `head -c 32 /dev/urandom \| base64` | No |
| `ADMIN_TOKEN` | Recommended | Bearer token for `/api/admin/stats` and `/api/healthz?diagnostics=1`. Without it admin endpoints answer 503. | No |
| `COOKIE_SECURE` | Set to `1` behind HTTPS | Marks session cookies `Secure`. Stage start.sh sets this. | No |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | For payments | Enables order creation + checkout verification. Unset → endpoints 503. | **Yes: owner approval + KYC** |
| `RAZORPAY_WEBHOOK_SECRET` | For webhooks | Verifies `X-Razorpay-Signature` on `/api/billing/razorpay/webhook`. | **Yes: owner approval** |
| `DEMO_BILLING` | No | `1` = allow no-payment plan switching; `0`/unset in production = disabled. Never enable on a live deployment. | **Yes: owner approval** |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical public URL used in examples/SEO. | No |
| `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` | Stage | Browsers ship pre-installed on the compute node. | No |

## 2. Build & deploy (ZCode stage)

```
cd pageforge
bun install
bunx prisma generate && bunx prisma db push   # schema sync (additive)
bun run build                                  # standalone output
bash /home/z/my-project/scripts/restage_pageforge.sh   # rebuilds stage + start.sh
```

`restage_pageforge.sh` assembles `.zcode-site/stage/` (server, static assets, Prisma client with runtime, seed DB), writes a `start.sh` that sets production env (persistent random `AUTH_SECRET` stored in `DATA_DIR/.auth-secret`, `COOKIE_SECURE=1`), and redeploys the public site. **Deploying a new build to the live stage requires owner approval.**

## 3. Database

- SQLite single-writer is sufficient for the current stage (see PERF.md for measured load).
- Schema changes: edit `prisma/schema.prisma` → `bunx prisma db push`. Additive changes only while customer data exists; destructive migrations need owner approval.
- Backups: the stage DB lives in `DATA_DIR/pageforge.db`. Back it up on a schedule before enabling live payments (crontab example in owner onboarding).

## 4. Verification before & after deploy

```
bun run test                       # 41 unit tests (auth, plans, ssrf, validation, ratelimit)
bash /home/z/my-project/scripts/verify_pageforge.sh   # 20+ step E2E chain vs http://127.0.0.1:3000
node /home/z/my-project/scripts/load_pageforge.mjs http://127.0.0.1:3000 12 3  # load smoke
```

The E2E chain must be green after every meaningful change. Record results in `docs/EXECUTION-LOG.md`.

## 5. Enabling live payments (owner checklist)

1. Complete Razorpay KYC; obtain live Key ID/Secret and webhook secret.
2. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in the stage environment.
3. In the Razorpay dashboard, register webhook URL `https://<domain>/api/billing/razorpay/webhook` for events `order.paid`, `payment.captured`, `payment.failed` with the same secret.
4. Do **not** set `DEMO_BILLING=1`.
5. Verify in Razorpay TEST mode first: create an order from the pricing page, pay with test card, confirm plan activation + billing-history row + admin revenue.
6. INR pricing conversion is fixed at 83 INR/USD in code (`order` route + admin stats). Revisit before launch — consider per-plan INR pricing set explicitly.

## 6. Known limitations (honest list)

- **Dev-mode hydration quirk (sandbox-specific):** `bun run dev` (Turbopack) does not attach React event handlers in this environment (broken HMR websocket). Always verify UI against the production standalone server (`bun run build && cp -r .next/static .next/standalone/.next/static && cp -r public .next/standalone/public && node .next/standalone/server.js`) — production hydration is verified working.
- Rate limiting and quota counting are in-process (single instance). Horizontal scaling requires Redis/Postgres first.
- No email service: no address verification, no password reset, no notification emails. Blocked on owner-provided SMTP/Resend credentials.
- No automated off-site backups yet.
- Chromium runs with `--no-sandbox` (required in containers without user namespaces); rendering targets are restricted to public URLs by the SSRF guard, and inputs are size/time-capped, but the renderer should eventually move to isolated workers (PLAN.md M-8).
- Legal pages (privacy/terms/refunds) are good-faith drafts — GST/export-of-services classification and final policy language need a qualified CA/lawyer (mission Phase 12 gate).
