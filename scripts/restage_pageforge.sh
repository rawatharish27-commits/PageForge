#!/usr/bin/env bash
# Rebuild the ZCode Sites stage from the current pageforge build + write start.sh.
set -euo pipefail
cd /home/z/my-project/pageforge

rm -rf .zcode-site/stage
mkdir -p .zcode-site/stage/.next .zcode-site/stage/seed-data
cp -r .next/standalone/. .zcode-site/stage/
cp -r .next/static .zcode-site/stage/.next/static
cp -r public .zcode-site/stage/public
mkdir -p .zcode-site/stage/node_modules/.prisma
cp -r node_modules/.prisma/client/. .zcode-site/stage/node_modules/.prisma/client/
# Turbopack's standalone trace ships @prisma/client without its runtime/ folder
# (generated .prisma/client requires @prisma/client/runtime/library.js) — ship
# the full package so the query engine can load in the cloud runtime.
rm -rf .zcode-site/stage/node_modules/@prisma/client
cp -r node_modules/@prisma/client .zcode-site/stage/node_modules/@prisma/client
cp /tmp/pf-seed.db .zcode-site/stage/seed-data/pageforge-seed.db
rm -f .zcode-site/stage/.env

# Turbopack vendored shims are RELATIVE symlinks into node_modules. The ZCode
# packer follows them and then drops the original package, so the cloud /app
# loses node_modules/@prisma/client (and playwright). Replace each shim with a
# real copy so both the shim id path and the real package path exist as files.
for link in .zcode-site/stage/.next/node_modules/@prisma/* .zcode-site/stage/.next/node_modules/playwright-*; do
  if [ -L "$link" ]; then
    target="$(readlink -f "$link")"
    rm "$link"
    mkdir -p "$link"
    cp -rL "$target"/. "$link"/
  fi
done
# Safety: the stage must not contain any remaining symlinks.
remaining=$(find .zcode-site/stage -type l | wc -l)
echo "remaining symlinks in stage: $remaining"

cat > .zcode-site/stage/start.sh << 'STARTEOF'
#!/usr/bin/env bash
# ZCode Sites start.sh for PageForge API (Next.js standalone server).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

export NODE_ENV=production
export NEXT_TELEMETRY_DISABLED=1
export PORT="${PORT:-3000}"
export HOST="::" HOSTNAME="::"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}"
export DATA_DIR="${DATA_DIR:-$PWD/data}"
mkdir -p "$DATA_DIR"

if [ ! -f "$DATA_DIR/pageforge.db" ]; then
  cp seed-data/pageforge-seed.db "$DATA_DIR/pageforge.db" || true
fi
export DATABASE_URL="file:$DATA_DIR/pageforge.db"

# Persist a strong session secret across restarts so users stay signed in.
SECRET_FILE="$DATA_DIR/.auth-secret"
if [ ! -s "$SECRET_FILE" ]; then
  head -c 32 /dev/urandom | base64 | tr -d '/+=' > "$SECRET_FILE"
  chmod 600 "$SECRET_FILE" 2>/dev/null || true
fi
export AUTH_SECRET="$(cat "$SECRET_FILE")"

# Terminate HTTPS at the platform gateway — cookies must be Secure markers.
export COOKIE_SECURE=1
export NEXT_PUBLIC_SITE_URL="https://pageforge-api-iff9.zai-ai.site"

# Razorpay keys intentionally unset: billing stays gated (owner approval + KYC).
# DEMO_BILLING is intentionally NOT set: demo plan activation is OFF in production.
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

exec node server.js
STARTEOF
bash -n .zcode-site/stage/start.sh
echo "stage rebuilt:"
ls .zcode-site/stage
du -sh .zcode-site/stage
