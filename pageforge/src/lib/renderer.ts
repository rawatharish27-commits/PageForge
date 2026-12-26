import { chromium, type Browser, type Page } from 'playwright'
import { RENDER_TIMEOUT_MS } from '@/lib/plans'
import { assertPublicHttpUrl, installSsrfRouteGuard } from '@/lib/ssrf'

export class RenderError extends Error {
  status = 500
  constructor(message: string) {
    super(message)
    this.name = 'RenderError'
  }
}

/**
 * Shared headless Chromium instance.
 * The browser is launched lazily on first use and reused across requests;
 * each request gets its own browser context (clean cookies/storage).
 * If the browser crashes or disconnects it is relaunched on the next request.
 */
let browserPromise: Promise<Browser> | null = null

function launchBrowser(): Promise<Browser> {
  return chromium
    .launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
      ],
    })
    .then((browser) => {
      // Reset the singleton if the browser process dies, so the next request relaunches.
      browser.on('disconnected', () => {
        if (browserPromise) {
          browserPromise = null
        }
      })
      return browser
    })
    .catch((err) => {
      browserPromise = null
      const raw = err instanceof Error ? err.message : 'launch failed'
      // Missing browser binaries / system libraries (e.g. minimal hosting
      // environments) get a friendly, actionable message instead of a raw path.
      const friendly = /executable doesn't exist|browserType\.launch|no such file|cannot open shared object/i.test(raw)
        ? 'the rendering compute node is not attached to this deployment; the API is live and rendering enables automatically once compute is attached'
        : raw.split('\n')[0]
      throw new RenderError(`renderer unavailable in this environment: ${friendly}`)
    })
}

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = launchBrowser()
  }
  const browser = await browserPromise
  // If the browser already disconnected while we awaited, relaunch once.
  if (!browser.isConnected()) {
    browserPromise = launchBrowser()
    return browserPromise
  }
  return browser
}

/** Detect renderer availability without throwing. */
export async function isRendererAvailable(): Promise<boolean> {
  try {
    const browser = await getBrowser()
    const ctx = await browser.newContext()
    await ctx.close()
    return true
  } catch {
    return false
  }
}

interface RenderOutcome {
  buffer: Buffer
  durationMs: number
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new RenderError(`render timed out after ${ms / 1000}s (${label})`)), ms),
    ),
  ])
}

const HTML_SIZE_LIMIT = 1_500_000 // chars of HTML accepted via `html`

export interface PdfRequest {
  html?: string
  url?: string
  pageSize: 'A4' | 'Letter'
  /** Custom page size in mm — overrides pageSize when set. */
  widthMm?: number
  heightMm?: number
  orientation: 'portrait' | 'landscape'
  margin: string // CSS length applied to all sides, e.g. "12mm"
  filename: string
  displayHeaderFooter?: boolean
  headerTemplate?: string
  footerTemplate?: string
  pageRanges?: string
  scale?: number
}

export async function renderPdf(req: PdfRequest): Promise<RenderOutcome> {
  const started = Date.now()
  if (req.html && req.html.length > HTML_SIZE_LIMIT) {
    throw new RenderError('html input is too large')
  }

  // Hard cap for the entire job (navigation + network idle + pdf) so a wedged
  // Chromium can never hold an API request open indefinitely.
  return withTimeout(
    (async (): Promise<RenderOutcome> => {
      const browser = await getBrowser()
      const context = await browser.newContext()
      context.setDefaultTimeout(RENDER_TIMEOUT_MS)
      const page: Page = await context.newPage()

      try {
        // Auto-dismiss modal dialogs (alert/confirm/prompt) so a page cannot
        // wedge the render pipeline until timeout.
        page.on('dialog', (dialog) => {
          void dialog.dismiss().catch(() => {})
        })
        if (req.url) {
          const safeUrl = await assertPublicHttpUrl(req.url)
          await installSsrfRouteGuard(page)
          await page.goto(safeUrl, { waitUntil: 'load', timeout: RENDER_TIMEOUT_MS })
        } else if (req.html) {
          await page.setContent(req.html, { waitUntil: 'load', timeout: RENDER_TIMEOUT_MS })
        } else {
          throw new RenderError('provide either html or url')
        }
        await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {
          /* long-polling pages never go idle; proceed with what we have */
        })

        const useCustomSize = typeof req.widthMm === 'number' && typeof req.heightMm === 'number'
        const buffer = await page.pdf({
          ...(useCustomSize
            ? { width: `${req.widthMm}mm`, height: `${req.heightMm}mm` }
            : { format: req.pageSize }),
          landscape: req.orientation === 'landscape',
          printBackground: true,
          margin: {
            top: req.margin,
            bottom: req.margin,
            left: req.margin,
            right: req.margin,
          },
          ...(req.pageRanges ? { pageRanges: req.pageRanges } : {}),
          ...(typeof req.scale === 'number' ? { scale: req.scale } : {}),
          ...(req.displayHeaderFooter
            ? {
                displayHeaderFooter: true,
                headerTemplate: req.headerTemplate ?? '<span></span>',
                footerTemplate: req.footerTemplate ?? '<span></span>',
              }
            : {}),
        })
        if (!buffer || buffer.length === 0) throw new RenderError('empty PDF produced')
        return { buffer, durationMs: Date.now() - started }
      } catch (err) {
        if (err instanceof RenderError) throw err
        const msg = err instanceof Error ? err.message.split('\n').slice(0, 2).join(' ') : 'render failed'
        throw new RenderError(msg)
      } finally {
        await context.close().catch(() => {})
      }
    })(),
    RENDER_TIMEOUT_MS + 15_000,
    'pdf job',
  )
}

export interface ScreenshotRequest {
  url: string
  width: number
  height: number
  format: 'png' | 'jpeg'
  fullPage: boolean
  quality?: number
}

export async function renderScreenshot(req: ScreenshotRequest): Promise<RenderOutcome> {
  const started = Date.now()
  const safeUrl = await assertPublicHttpUrl(req.url)

  return withTimeout(
    (async (): Promise<RenderOutcome> => {
      const browser = await getBrowser()
      const context = await browser.newContext({
        viewport: { width: req.width, height: req.height },
        deviceScaleFactor: 1,
      })
      context.setDefaultTimeout(RENDER_TIMEOUT_MS)
      const page = await context.newPage()

      try {
        // Auto-dismiss modal dialogs so a page cannot wedge the capture.
        page.on('dialog', (dialog) => {
          void dialog.dismiss().catch(() => {})
        })
        await installSsrfRouteGuard(page)
        await page.goto(safeUrl, { waitUntil: 'load', timeout: RENDER_TIMEOUT_MS })
        await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {})

        const buffer = await page.screenshot({
          type: req.format,
          fullPage: req.fullPage,
          ...(req.format === 'jpeg' && req.quality ? { quality: req.quality } : {}),
        })
        if (!buffer || buffer.length === 0) throw new RenderError('empty screenshot produced')
        return { buffer, durationMs: Date.now() - started }
      } catch (err) {
        if (err instanceof RenderError) throw err
        if (err instanceof Error && err.message.includes('net::ERR')) {
          throw new RenderError(`target site could not be loaded (${err.message.split(' ').pop()})`)
        }
        const msg = err instanceof Error ? err.message.split('\n').slice(0, 2).join(' ') : 'screenshot failed'
        throw new RenderError(msg)
      } finally {
        await context.close().catch(() => {})
      }
    })(),
    RENDER_TIMEOUT_MS + 15_000,
    'screenshot job',
  )
}
