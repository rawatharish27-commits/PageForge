// Visual check: screenshot key pages of the running PageForge app
const { chromium } = require('/home/z/my-project/pageforge/node_modules/playwright')
const fs = require('fs')
async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  fs.mkdirSync('/tmp/pf-ui', { recursive: true })
  const shots = [
    ['http://127.0.0.1:3000/', 'landing'],
    ['http://127.0.0.1:3000/pricing', 'pricing'],
    ['http://127.0.0.1:3000/docs', 'docs'],
    ['http://127.0.0.1:3000/dashboard', 'dashboard-redirect'],
  ]
  for (const [url, name] of shots) {
    const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 })
    await page.screenshot({ path: `/tmp/pf-ui/${name}.png`, fullPage: false })
    console.log(name, resp.status())
  }
  await browser.close()
}
main().catch(e => { console.error(e.message); process.exit(1) })
