// Verify the shipped Chromium bundle: extract the tar.xz via python3 tarfile
// (the same path start.sh uses on the cloud), render a PDF + screenshot using
// ONLY the extracted browser (PLAYWRIGHT_BROWSERS_PATH) and bundled libs.
const { execSync } = require('node:child_process')
const { mkdirSync, rmSync, existsSync } = require('node:fs')

const TMP = '/tmp/pf-bundle-verify'
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
execSync(
  `python3 - <<'PYEOF'\n` +
  `import tarfile\n` +
  `with tarfile.open('/tmp/pf-browser-bundle/chrome-headless-shell.tar.xz', mode='r:xz') as tf:\n` +
  `    tf.extractall('${TMP}')\n` +
  `PYEOF`,
  { stdio: 'pipe' },
)

const exe = `${TMP}/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell`
if (!existsSync(exe)) throw new Error('executable missing after extraction')
console.log('extracted OK:', exe)

process.env.PLAYWRIGHT_BROWSERS_PATH = TMP
process.env.LD_LIBRARY_PATH = `${TMP}/chromium_libs:${process.env.LD_LIBRARY_PATH || ''}`
// Use a generated fonts.conf exactly like start.sh does (only bundled fonts).
const fontconf = `${TMP}/fonts.conf`
require('node:fs').writeFileSync(
  fontconf,
  `<?xml version="1.0"?>\n<fontconfig>\n  <dir>${TMP}/fonts</dir>\n  <cachedir>/tmp/pf-bundle-verify/fcache</cachedir>\n  <alias><family>sans-serif</family><prefer><family>DejaVu Sans</family><family>Noto Sans SC</family></prefer></alias>\n  <alias><family>serif</family><prefer><family>DejaVu Serif</family></prefer></alias>\n  <alias><family>monospace</family><prefer><family>DejaVu Sans Mono</family></prefer></alias>\n</fontconfig>\n`,
)
process.env.FONTCONFIG_FILE = fontconf

const { chromium } = require('/home/z/my-project/pageforge/node_modules/playwright')

;(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  })
  const page = await browser.newPage()
  await page.setContent(
    '<html><body><h1 style="font-family:Arial">Bundle verify OK</h1><p style="font-family:sans-serif">Latin text</p><p style="font-family:sans-serif">CJK: PageForge rendering test</p></body></html>',
  )
  const pdf = await page.pdf({ format: 'A4' })
  const shot = await page.screenshot({ type: 'png' })
  await browser.close()
  if (!pdf.subarray(0, 5).toString().startsWith('%PDF-')) throw new Error('PDF magic missing')
  if (shot.subarray(1, 4).toString() !== 'PNG') throw new Error('PNG magic missing')
  // Glyph sanity: a page with real text must not be a blank PDF — check it is
  // not suspiciously tiny (font-less Chromium emits ~1-2 KB PDFs with no text).
  if (pdf.length < 4000) throw new Error(`PDF suspiciously small (${pdf.length} bytes) — fonts likely missing`)
  console.log(`PDF ${pdf.length} bytes, PNG ${shot.length} bytes — bundle verified (fonts + libs)`)
})().catch((e) => { console.error('VERIFY FAILED:', e.message); process.exit(1) })
