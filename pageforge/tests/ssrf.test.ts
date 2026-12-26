import { describe, it, expect } from 'vitest'
import { assertPublicHttpUrl, SsrfError } from '@/lib/ssrf'

const accepts = async (url: string) => {
  const out = await assertPublicHttpUrl(url)
  expect(out).toBeTruthy()
}

const rejects = async (url: string) => {
  await expect(assertPublicHttpUrl(url)).rejects.toBeInstanceOf(SsrfError)
}

describe('assertPublicHttpUrl (SSRF guard)', () => {
  it('accepts public IP literals without DNS', async () => {
    await accepts('https://1.1.1.1/')
    await accepts('http://8.8.8.8/path?q=1')
  })

  it('accepts public hostnames by resolving DNS', async () => {
    await accepts('https://example.com/')
  })

  it('rejects non-http protocols', async () => {
    await rejects('file:///etc/passwd')
    await rejects('ftp://1.1.1.1/')
    await rejects('gopher://1.1.1.1/')
    await rejects('javascript:alert(1)')
  })

  it('rejects non-standard ports', async () => {
    await rejects('http://1.1.1.1:8080/')
    await rejects('http://1.1.1.1:22/')
    await rejects('http://1.1.1.1:3000/')
  })

  it('rejects embedded credentials', async () => {
    await rejects('http://user:pass@1.1.1.1/')
  })

  it('rejects localhost and internal hostnames', async () => {
    await rejects('http://localhost/')
    await rejects('http://foo.localhost/')
    await rejects('http://service.internal/')
    await rejects('http://printer.local/')
    await rejects('http://metadata.google.internal/')
  })

  it('rejects private IPv4 ranges', async () => {
    await rejects('http://127.0.0.1/')
    await rejects('http://10.0.0.1/')
    await rejects('http://172.16.0.5/')
    await rejects('http://172.31.255.255/')
    await rejects('http://192.168.1.1/')
    await rejects('http://169.254.169.254/latest/meta-data/')
    await rejects('http://100.64.0.1/')
    await rejects('http://0.0.0.0/')
  })

  it('rejects private IPv6 ranges, including hex-form IPv4-mapped bypasses', async () => {
    await rejects('http://[::1]/')
    await rejects('http://[fe80::1]/')
    await rejects('http://[fd00:ec2::254]/')
    await rejects('http://[::ffff:127.0.0.1]/')
    // Hex-form mapped literals (regression: bypassed the dotted-quad-only check)
    await rejects('http://[::ffff:7f00:1]/')
    await rejects('http://[::ffff:a00:1]/') // 10.0.0.1
    await rejects('http://[::ffff:c0a8:1]/') // 192.168.0.1
    await rejects('http://[::ffff:a9fe:a9fe]/') // 169.254.169.254 (cloud metadata)
  })

  it('rejects unresolvable hostnames', async () => {
    await rejects('http://this-host-does-not-exist-9x7q2w.invalid/')
  })

  it('rejects malformed URLs', async () => {
    await rejects('not-a-url')
    await rejects('http://')
  })
})
