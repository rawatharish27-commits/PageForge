import { describe, it, expect } from 'vitest'
import { generateApiKey, hashApiKey, keyDisplayPrefix } from '@/lib/apikeys'

describe('api key generation', () => {
  it('produces pf_live_ prefixed keys with 32 hex chars', () => {
    const key = generateApiKey()
    expect(key.startsWith('pf_live_')).toBe(true)
    expect(key).toHaveLength('pf_live_'.length + 32)
    expect(/^pf_live_[0-9a-f]{32}$/.test(key)).toBe(true)
  })

  it('never generates the same key twice (sampled)', () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateApiKey()))
    expect(seen.size).toBe(200)
  })
})

describe('api key hashing', () => {
  it('hashes deterministically and never leaks the raw key', () => {
    const key = generateApiKey()
    const h1 = hashApiKey(key)
    const h2 = hashApiKey(key)
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
    expect(h1).not.toContain(key)
  })

  it('different keys hash differently', () => {
    expect(hashApiKey(generateApiKey())).not.toBe(hashApiKey(generateApiKey()))
  })
})

describe('key display prefix', () => {
  it('is the first 12 characters', () => {
    const key = 'pf_live_abcdef0123456789'
    expect(keyDisplayPrefix(key)).toBe('pf_live_abcd')
    expect(keyDisplayPrefix(key)).toHaveLength(12)
  })
})
