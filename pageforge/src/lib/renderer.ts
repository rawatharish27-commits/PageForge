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

/**
 * Launch flag sets, tried in order. Some hosting runtimes (gVisor-class
 * function sandboxes, minimal containers) kill the default zygote process —
 * `--no-zygote` and, as a last resort, `--single-process` let the browser
 * start there. The first set that works is remembered for subsequent
 * launches so healthy runtimes never pay the fallback cost.
 */
const BASE_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-color-profile=srgb',
]
const LAUNCH_ARG_SETS: string[][] = [
  BASE_ARGS,
  [...BASE_ARGS, '--no-zygote', '--no-first-run'],
  [...BASE_ARGS, '--no-zygote', '--single-process'],
]
let workingArgSetIndex = -1
const launchFailures: string[] = []

function launchWithArgs(args: string[]): Promise<Browser> {
  return chromium
    .launch({ headless: true, args })
    .then((browser) => {
      // Reset the singleton if the browser process dies, so the next request relaunches.
      browser.on('disconnected', () => {
        if (browserPromise) {
          browserPromise = null
        }
      })
      return browser
    })
}

async function launchBrowser(): Promise<Browser> {
  launchFailures.length = 0
  // Try the remembered working flag set first, then the rest in order.
  const order = workingArgSetIndex >= 0
    ? [workingArgSetIndex, ...LAUNCH_ARG_SETS.map((_, i) => i).filter((i) => i !== workingArgSetIndex)]
    : LAUNCH_ARG_SETS.map((_, i) => i)
  for (const idx of order) {
    try {
      const browser = await launchWithArgs(LAUNCH_ARG_SETS[idx])
      workingArgSetIndex = idx
      return browser
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err)
      launchFailures.push(`args#${idx}: ${raw.split('\n')[0].slice(0, 220)}`)
    }
  }
  // All flag sets failed — surface every attempt so deployments are diagnosable.
  const lastLine = launchFailures[launchFailures.length - 1]?.split('detail:')?.pop() ?? ''
  const joined = launchFailures.join(' | ').slice(0, 900)
  const friendly = /executable doesn't exist|browserType\.launch|no such file|cannot open shared object/i.test(lastLine)
    ? 'the bundled browser is not present or cannot be loaded (bundle extraction failed, or the data dir holding the extracted browser was recycled)'
    : 'the browser process starts but closes immediately in this runtime (see detail for each launch attempt)'
  throw new RenderError(`renderer unavailable: ${friendly} (attempts: ${joined})`)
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

/** Detect renderer availability without throwing, with the failure reason. */
export async function rendererDiagnostics(): Promise<{ available: boolean; error?: string }> {
  try {
    const browser = await getBrowser()
    const ctx = await browser.newContext()
    await ctx.close()
    return { available: true }
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err)
    return { available: false, error: raw.split('\n')[0].slice(0, 300) }
  }
}

/** True when the error indicates the browser process died mid-operation. */
function isBrowserDeath(msg: string): boolean {
  return /target page, context or browser has been closed|browser has been closed|browser has crashed|browser disconnected|session closed/i.test(msg)
}

/**
 * Run a render job against the shared browser with crash resilience:
 * restricted hosting runtimes (seccomp/namespace-filtered functions) can kill
 * the browser's utility processes on real page navigation even though launch
 * and setContent succeed. On a mid-job browser death this relaunches and
 * escalates to the next, more self-contained launch flag set (--no-zygote,
 * then --single-process), remembering whichever set survives.
 */
async function withResilientBrowser<T>(job: (browser: Browser) => Promise<T>): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const browser = await getBrowser()
      return await job(browser)
    } catch (err) {
      lastErr = err
      const msg = err instanceof Error ? err.message : String(err)
      if (!isBrowserDeath(msg)) throw err
      if (attempt < 2 && workingArgSetIndex + 1 < LAUNCH_ARG_SETS.length) {
        workingArgSetIndex += 1 // escalate for this relaunch and all future ones
      }
      browserPromise = null // force relaunch with the (possibly escalated) set
    }
  }
  throw lastErr
}

/** Detect renderer availability without throwing. */
export async function isRendererAvailable(): Promise<boolean> {
  return (await rendererDiagnostics()).available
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
    withResilientBrowser(async (browser: Browser): Promise<RenderOutcome> => {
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
    }),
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
    withResilientBrowser(async (browser: Browser): Promise<RenderOutcome> => {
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
    }),
    RENDER_TIMEOUT_MS + 15_000,
    'screenshot job',
  )
}
