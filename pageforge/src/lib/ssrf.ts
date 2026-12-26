import { lookup } from 'dns/promises'

/**
 * SSRF guard: only public http/https URLs may be fetched by the renderer.
 * Blocks localhost, private/link-local ranges, cloud metadata endpoints,
 * non-standard ports, and embedded credentials. DNS is resolved up-front and
 * every resolved address must be public.
 */

export class SsrfError extends Error {
  status = 422
  constructor(message: string) {
    super(message)
    this.name = 'SsrfError'
  }
}

const ALLOWED_PORTS = new Set(['', '80', '443'])
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'metadata.google.internal',
  'metadata.goog',
])

function ipv4ToLong(ip: string): number {
  const parts = ip.split('.').map(Number)
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

function inCidr4(ip: string, cidr: string): boolean {
  const [base, bitsStr] = cidr.split('/')
  const bits = Number(bitsStr)
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  return (ipv4ToLong(ip) & mask) === (ipv4ToLong(base) & mask)
}

const BLOCKED_V4_RANGES = [
  '0.0.0.0/8', // "this network"
  '10.0.0.0/8', // private
  '100.64.0.0/10', // CGNAT
  '127.0.0.0/8', // loopback
  '169.254.0.0/16', // link-local + cloud metadata (169.254.169.254)
  '172.16.0.0/12', // private
  '192.0.0.0/24', // IETF protocol assignments
  '192.168.0.0/16', // private
  '198.18.0.0/15', // benchmarking
  '224.0.0.0/4', // multicast
  '240.0.0.0/4', // reserved
]

function isPrivateIpv4(ip: string): boolean {
  return BLOCKED_V4_RANGES.some((cidr) => inCidr4(ip, cidr))
}

function isPrivateIpv6(ip: string): boolean {
  const addr = ip.toLowerCase()
  if (addr === '::' || addr === '::1') return true
  if (addr.startsWith('fe8') || addr.startsWith('fe9') || addr.startsWith('fea') || addr.startsWith('feb')) return true // fe80::/10 link-local
  if (addr.startsWith('fc') || addr.startsWith('fd')) return true // fc00::/7 unique-local (incl. fd00:ec2::254 metadata)
  if (addr.startsWith('100::')) return true // discard-only
  if (addr.startsWith('2001:db8:')) return true // documentation
  if (addr.startsWith('::ffff:')) {
    const v4 = addr.slice(7)
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(v4)) return isPrivateIpv4(v4)
  }
  return false
}

function isPrivateAddress(ip: string): boolean {
  return ip.includes(':') ? isPrivateIpv6(ip) : isPrivateIpv4(ip)
}

function isIpLiteral(host: string): boolean {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith('[')
}

function normalizeIpv6Literal(host: string): string {
  return host.startsWith('[') ? host.slice(1, -1) : host
}

/** Validate a URL and resolve its DNS. Returns the normalized URL string. */
export async function assertPublicHttpUrl(raw: string): Promise<string> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new SsrfError('Invalid URL.')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SsrfError('Only http and https URLs are allowed.')
  }
  if (ALLOWED_PORTS.has(url.port) === false) {
    throw new SsrfError('Only ports 80 and 443 are allowed.')
  }
  if (url.username || url.password) {
    throw new SsrfError('URLs with embedded credentials are not allowed.')
  }

  const host = url.hostname.toLowerCase()
  if (!host) throw new SsrfError('URL is missing a hostname.')
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    throw new SsrfError('Access to internal hostnames is blocked.')
  }

  if (isIpLiteral(host)) {
    const ip = normalizeIpv6Literal(host)
    if (isPrivateAddress(ip)) {
      throw new SsrfError('Access to private or metadata IP addresses is blocked.')
    }
    return url.toString()
  }

  // Resolve DNS and verify every returned address is public.
  let addresses: { address: string }[]
  try {
    addresses = await lookup(host, { all: true, verbatim: true })
  } catch {
    throw new SsrfError('Could not resolve the URL hostname.')
  }
  if (addresses.length === 0) throw new SsrfError('Could not resolve the URL hostname.')
  for (const { address } of addresses) {
    if (isPrivateAddress(address)) {
      throw new SsrfError('The hostname resolves to a private or metadata IP address, which is blocked.')
    }
  }
  return url.toString()
}

// ---------------------------------------------------------------------------
// Playwright route interceptor: re-validates every request the page makes
// (document, redirects, subresources) so a public page cannot bounce the
// renderer back at internal addresses.
// ---------------------------------------------------------------------------

const dnsCache = new Map<string, { ok: boolean; expires: number }>()
const DNS_TTL_MS = 30_000

async function isHostPublicCached(host: string): Promise<boolean> {
  if (isIpLiteral(host)) return !isPrivateAddress(normalizeIpv6Literal(host))
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) return false

  const cached = dnsCache.get(host)
  if (cached && cached.expires > Date.now()) return cached.ok

  let ok = false
  try {
    const addresses = await lookup(host, { all: true, verbatim: true })
    ok = addresses.length > 0 && addresses.every((a) => !isPrivateAddress(a.address))
  } catch {
    ok = false
  }
  dnsCache.set(host, { ok, expires: Date.now() + DNS_TTL_MS })
  return ok
}

/** Install an abort-on-private-request handler on a Playwright page. */
export async function installSsrfRouteGuard(page: import('playwright').Page): Promise<void> {
  await page.route('**/*', async (route) => {
    try {
      const requestUrl = new URL(route.request().url())
      if (requestUrl.protocol !== 'http:' && requestUrl.protocol !== 'https:') {
        return route.abort('denied')
      }
      const host = requestUrl.hostname.toLowerCase()
      const publicHost = await isHostPublicCached(host)
      if (!publicHost) return route.abort('denied')
      return route.continue()
    } catch {
      return route.abort('denied')
    }
  })
}
