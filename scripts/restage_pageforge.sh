#!/usr/bin/env bash
# Rebuild the ZCode Sites stage from the current pageforge build + write start.sh.
set -euo pipefail
cd /home/z/my-project/pageforge

rm -rf .zcode-site/stage
mkdir -p .zcode-site/stage/.next .zcode-site/stage/seed-data .zcode-site/stage/browsers
cp -r .next/standalone/. .zcode-site/stage/
# Chromium headless-shell bundle (extracted by start.sh into $DATA_DIR on first
# boot) — the cloud runtime ships no browser and has no apt. Package contract
# caps any single file at 25 MB, so ship the tarball as 20 MB split parts with
# a checksum; start.sh verifies (sha256) and streams it into $DATA_DIR via
# python3 tarfile (no tar/xz binaries on the cloud).
BROWSER_BUNDLE=/tmp/pf-browser-bundle/chrome-headless-shell.tar.xz
if [ ! -s "$BROWSER_BUNDLE" ]; then
  bash /home/z/my-project/scripts/build_browser_bundle.sh
fi
rm -f .zcode-site/stage/browsers/chrome-headless-shell.tar.xz.part-*
split -b 20m -d "$BROWSER_BUNDLE" .zcode-site/stage/browsers/chrome-headless-shell.tar.xz.part-
sha256sum "$BROWSER_BUNDLE" | awk '{print $1"  chrome-headless-shell.tar.xz"}' > .zcode-site/stage/browsers/SHA256SUMS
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

rm -rf .zcode-site/stage/node_modules/@img .zcode-site/stage/node_modules/sharp
# Prune dead weight for the 512 MB cloud disk budget (app + $DATA_DIR):
#  - @img/sharp: no next/image usage in the app (37 MB)
#  - @prisma/client wasm-base64 engines for other databases: Node library
#    engine uses the .so.node in .prisma/client (~45 MB)
#  - .next source maps: production stack traces only (16 MB)
find .zcode-site/stage/node_modules/@prisma/client/runtime -maxdepth 1 -name 'query_engine_bg.*.wasm-base64.*' -delete 2>/dev/null || true
find .zcode-site/stage/.next -name '*.map' -delete 2>/dev/null || true
# Turbopack vendored shims are RELATIVE symlinks into node_modules. The ZCode
# packer follows them and then drops the original package, so the cloud /app
# loses node_modules/@prisma/client (and playwright). Replace each shim with a
# real copy so both the shim id path and the real package path exist as files.
# (@img/sharp removed: no next/image usage — saves 37 MB and stays under the
# 200 MB package limit once the browser bundle is included.)
for link in .zcode-site/stage/.next/node_modules/@prisma/* .zcode-site/stage/.next/node_modules/playwright-*; do
  if [ -L "$link" ]; then
    target="$(readlink -f "$link")"
    rm "$link"
    mkdir -p "$link"
    cp -rL "$target"/. "$link"/
  fi
done
# The shim replacement re-copied full packages — re-prune what it brought back.
find .zcode-site/stage/node_modules/@prisma/client/runtime .zcode-site/stage/.next/node_modules -name '*wasm-base64*' -type f -delete 2>/dev/null || true
find .zcode-site/stage/.next -name '*.map' -type f -delete 2>/dev/null || true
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

# Chromium headless shell for PDF/screenshot rendering: extracted once into the
# persistent data dir on first boot, reused afterwards. The bundle also carries
# the non-glibc shared libraries the slim cloud image lacks (nss, pango, cairo,
# X client stack) via LD_LIBRARY_PATH.
export PLAYWRIGHT_BROWSERS_PATH="$DATA_DIR/browsers-runtime"
BUNDLE_VER="$(cut -d' ' -f1 "$PWD/browsers/SHA256SUMS")"
if [ ! -x "$PLAYWRIGHT_BROWSERS_PATH/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell" ] \
   || [ "$(cat "$PLAYWRIGHT_BROWSERS_PATH/.bundle-version" 2>/dev/null)" != "$BUNDLE_VER" ]; then
  echo "[start] assembling + extracting chromium headless shell (first boot or bundle update)..."
  rm -rf "$PLAYWRIGHT_BROWSERS_PATH"
  mkdir -p "$PLAYWRIGHT_BROWSERS_PATH"
  ACTUAL="$(cat "$PWD"/browsers/chrome-headless-shell.tar.xz.part-* | python3 -c '
import sys, hashlib
h = hashlib.sha256()
for chunk in iter(lambda: sys.stdin.buffer.read(1 << 20), b""):
    h.update(chunk)
print(h.hexdigest())
')"
  if [ "$ACTUAL" != "$BUNDLE_VER" ]; then
    echo "[start] WARN: browser bundle checksum mismatch — rendering endpoints will report unavailable"
  else
    cat "$PWD"/browsers/chrome-headless-shell.tar.xz.part-* | BROWSERS_DEST="$PLAYWRIGHT_BROWSERS_PATH" python3 -c '
import os, sys, tarfile
with tarfile.open(fileobj=sys.stdin.buffer, mode="r|xz") as tf:
    try:
        tf.extractall(os.environ["BROWSERS_DEST"], filter="data")
    except TypeError:
        tf.extractall(os.environ["BROWSERS_DEST"])
' && echo "[start] browser extraction done" \
      || echo "[start] WARN: browser bundle extraction failed — rendering endpoints will report unavailable"
  fi
  echo "$BUNDLE_VER" > "$PLAYWRIGHT_BROWSERS_PATH/.bundle-version"
  # Free the ~84 MB of parts — ONLY on the cloud (/app): a local boot must not
  # destroy the stage artifacts that the packer needs for deployment.
  if [ "$PWD" = "/app" ]; then
    rm -f "$PWD"/browsers/chrome-headless-shell.tar.xz.part-* 2>/dev/null || true
  fi
fi
export LD_LIBRARY_PATH="$PLAYWRIGHT_BROWSERS_PATH/chromium_libs${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"

# Fonts: the cloud image ships none. Generate fonts.conf with runtime paths so
# Chromium renders real glyphs (Latin + Arial/Times substitutes + CJK).
# NOTE: Chromium headless-shell's per-glyph fontconfig fallback is unreliable
# in this runtime, so CJK pages should reference a CJK family explicitly
# (e.g. font-family: Arial, 'WenQuanYi Zen Hei', sans-serif) — documented in
# DEPLOY.md and on the /documentation page.
FONTCONF="$PLAYWRIGHT_BROWSERS_PATH/fonts.conf"
cat > "$FONTCONF" << FCEOF
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>$PLAYWRIGHT_BROWSERS_PATH/fonts</dir>
  <cachedir>$DATA_DIR/fontconfig-cache</cachedir>
  <match target="pattern">
    <test name="lang"><string>zh</string></test>
    <edit name="family" mode="prepend" binding="strong"><string>WenQuanYi Zen Hei</string></edit>
  </match>
  <alias><family>sans-serif</family><prefer><family>DejaVu Sans</family><family>WenQuanYi Zen Hei</family></prefer></alias>
  <alias><family>serif</family><prefer><family>DejaVu Serif</family><family>WenQuanYi Zen Hei</family></prefer></alias>
  <alias><family>monospace</family><prefer><family>DejaVu Sans Mono</family><family>WenQuanYi Zen Hei</family></prefer></alias>
  <alias><family>Helvetica</family><prefer><family>Liberation Sans</family></prefer></alias>
  <alias><family>Arial</family><prefer><family>Liberation Sans</family></prefer></alias>
  <alias><family>Times New Roman</family><prefer><family>Liberation Serif</family></prefer></alias>
  <alias><family>Times</family><prefer><family>Liberation Serif</family></prefer></alias>
  <alias><family>Courier New</family><prefer><family>Liberation Mono</family></prefer></alias>
  <alias><family>Courier</family><prefer><family>Liberation Mono</family></prefer></alias>
</fontconfig>
FCEOF
export FONTCONFIG_FILE="$FONTCONF"
export XDG_CACHE_HOME="$DATA_DIR/fontconfig-cache"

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
# Browser binaries ship in the package (browsers/*.tar.gz) — downloads disabled.
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

exec node server.js
STARTEOF
bash -n .zcode-site/stage/start.sh
echo "stage rebuilt:"
ls .zcode-site/stage
du -sh .zcode-site/stage
