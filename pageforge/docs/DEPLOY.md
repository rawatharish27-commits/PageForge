# PageForge — Deployment & Environment Guide

## 0. Live deployment architecture (ZCode Sites, 2026-12-26)

The production site runs on ZCode Sites (`https://pageforge-api-iff9.zai-ai.site`, site "PageForge API"). The cloud runtime is **Alibaba Cloud Linux 8 family (glibc 2.28, kernel 5.10), 1 vCPU / 1 GB RAM / 512 MB disk shared by /app and $DATA_DIR**, with Node 24 + Python 3.12 preinstalled — **no Chromium, no fonts, no apt**. The deploy therefore ships a self-contained rendering stack:

- `browsers/chrome-headless-shell.tar.xz.part-*` — Playwright-revision-1200 headless Chromium + **AlmaLinux 8 shared libraries** (glibc-2.28-compatible; Debian 12 libs die with GLIBC_2.38 symbol errors) + fonts (DejaVu, Liberation, Noto Sans SC, WenQuanYi Zen Hei). Built by `scripts/build_browser_bundle.sh` (+ `scripts/fetch_al8_libs.py`, verified by `scripts/check_bundle_closure.py` — a strict readelf DT_NEEDED-graph check; do not trust local ldd).
- `start.sh` verifies the bundle SHA256, streams it into `$DATA_DIR/browsers-runtime` via python3 tarfile (cloud has no tar binary), sets `PLAYWRIGHT_BROWSERS_PATH`, `LD_LIBRARY_PATH` and a generated `fonts.conf` (`FONTCONFIG_FILE`), and marks the extraction with `.bundle-version` so bundle updates re-extract.
- **The browser performs zero direct network I/O.** Every request the page makes is validated (SSRF policy) and fetched by node, then injected via Playwright `route.fulfill` (`src/lib/ssrf.ts`) — the platform's syscall sandbox kills Chromium's own networking (Seccomp=2), and this also removes the DNS-rebinding class entirely.
- Deploy: `bun run build && bash /home/z/my-project/scripts/restage_pageforge.sh && node /home/z/my-project/skills/site-deploy/scripts/zcode-site.mjs deploy .zcode-site/stage` (run from `pageforge/`; the `.zcode-site.json` links the project to the site). Post-deploy verification: `bash /home/z/my-project/scripts/verify_pageforge.sh https://pageforge-api-iff9.zai-ai.site`.
- Package budget: 157 MB unpacked / ~93 MB compressed (limits 400/200 MB, ≤25 MB per file — hence the 20 MB split parts). Boot peak disk ≈ 410 MB.
- Platform quirks: the Aliyun WAF in front of the site returns 405 for the literal `/docs` path (`/documentation` works — the 308 redirect stays in code for other environments); `$DATA_DIR` (incl. the SQLite DB) is ephemeral per instance.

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
