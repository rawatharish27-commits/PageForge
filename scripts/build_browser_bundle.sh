#!/usr/bin/env bash
# Build the Chromium headless-shell bundle shipped inside the ZCode stage.
#
# Why: the ZCode cloud runtime is Debian 12 x86-64 WITHOUT Chromium, fonts,
# or apt, so Playwright cannot download or run a browser there. The stage
# instead ships chrome-headless-shell (playwright revision 1200) as a
# tar.xz that start.sh extracts into $DATA_DIR on first boot (streamed via
# python3 tarfile — tar/xz binaries are not guaranteed on the cloud), plus:
#   - chromium_libs/: the TRANSITIVE shared-library closure of the browser
#     (recursive ldd) excluding glibc core / libstdc++ / libgcc (the slim
#     image provably has glibc, and node itself links libstdc++/libgcc_s),
#     wired via LD_LIBRARY_PATH;
#   - fonts/: DejaVu + Liberation + Noto Sans SC Regular so rendered PDFs
#     contain real glyphs (Latin, metric-compatible Arial/Times substitutes,
#     CJK). start.sh writes a fonts.conf with $DATA_DIR paths and sets
#     FONTCONFIG_FILE.
#
# Disk budget (cloud: 512 MB total for /app + $DATA_DIR):
#   extracted browser ~231 MB, app ~161 MB, xz parts ~72 MB.
#
# Output: /tmp/pf-browser-bundle/chrome-headless-shell.tar.xz
set -euo pipefail

SHELL_DIR="$HOME/.cache/ms-playwright/chromium_headless_shell-1200"
BIN="$SHELL_DIR/chrome-headless-shell-linux64/chrome-headless-shell"
OUT_DIR="/tmp/pf-browser-bundle"
OUT_TAR="$OUT_DIR/chrome-headless-shell.tar.xz"

[ -x "$BIN" ] || { echo "chrome-headless-shell not found at $BIN" >&2; exit 1; }

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR/pack"

# ---------------------------------------------------------------------------
# 1. Shared libraries: fetched from AlmaLinux 8 mirrors (RPM extraction via
#    python3 + rpmfile). The ZCode cloud runs the AL8/RHEL-8 family with
#    glibc 2.28 — Debian 12 libs require GLIBC_2.38/2.39 and the browser
#    loader dies instantly there (proven via /api/debug/renderer-probe).
#    Output: chromium_libs/*.so* (glibc-2.28-compatible, no symlinks).
# ---------------------------------------------------------------------------
python3 /home/z/my-project/scripts/fetch_al8_libs.py "$OUT_DIR/pack"

# ---------------------------------------------------------------------------
# 2. Fonts: DejaVu (generic sans/serif/mono), Liberation (metric-compatible
#    Arial/Times/Courier substitutes — invoice HTML uses those stacks),
#    Noto Sans SC Regular + WenQuanYi Zen Hei (CJK; Chrome synthesizes bold;
#    WQY embeds properly as a TrueType subset — see DEPLOY.md). start.sh
#    generates fonts.conf with runtime paths.
# ---------------------------------------------------------------------------
FONTS="$OUT_DIR/pack/fonts"
mkdir -p "$FONTS"
cp /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf \
   /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf \
   /usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf \
   /usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf \
   /usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf \
   /usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf \
   /usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf \
   /usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf \
   /usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf \
   /usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf \
   /usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf \
   /usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf \
   /usr/share/fonts/truetype/wqy/wqy-zenhei.ttc \
   "$FONTS/"
echo "bundled fonts: $(ls "$FONTS" | wc -l) files"

# ---------------------------------------------------------------------------
# 3. Browser dir: strip UI locales except en-US (headless PDF rendering is
#    language-independent), non-essential helper files. Chromium's
#    LICENSE.headless_shell is kept (required by its BSD license when
#    redistributing). Shell dir lands as chromium_headless_shell-1200/.
# ---------------------------------------------------------------------------
cp -r "$SHELL_DIR" "$OUT_DIR/pack/chromium_headless_shell-1200"
SHELL64="$OUT_DIR/pack/chromium_headless_shell-1200/chrome-headless-shell-linux64"
if [ -d "$SHELL64/locales" ]; then
  find "$SHELL64/locales" -type f ! -name 'en-US.pak' -delete
fi
rm -rf "$SHELL64/hyphen-data" "$SHELL64/rpm.deps" "$SHELL64/DEPENDENCIES_VALIDATED"

# ---------------------------------------------------------------------------
# 4. Tar with xz -9 (python3 tarfile extracts it on the cloud; xz -9 gives
#    ~72 MB vs ~108 MB gzip, which the 512 MB disk budget requires).
# ---------------------------------------------------------------------------
XZ_OPT='-9' tar -cJf "$OUT_TAR" -C "$OUT_DIR/pack" chromium_headless_shell-1200 chromium_libs fonts
rm -rf "$OUT_DIR/pack"

echo "bundle: $OUT_TAR"
du -sh "$OUT_TAR"
