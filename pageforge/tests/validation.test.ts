import { describe, it, expect } from 'vitest'
import {
  signupSchema,
  loginSchema,
  createKeySchema,
  pdfRequestSchema,
  screenshotRequestSchema,
  demoPdfSchema,
  razorpayOrderSchema,
} from '@/lib/validation'

describe('signupSchema', () => {
  it('normalizes email and accepts strong passwords', () => {
    const r = signupSchema.safeParse({ email: '  User@Example.COM ', password: 'longenough1' })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.email).toBe('user@example.com')
  })

  it('rejects short passwords and invalid emails', () => {
    expect(signupSchema.safeParse({ email: 'a@b.co', password: 'short' }).success).toBe(false)
    expect(signupSchema.safeParse({ email: 'nope', password: 'longenough1' }).success).toBe(false)
  })
})

describe('pdfRequestSchema', () => {
  it('accepts html or url input', () => {
    expect(pdfRequestSchema.safeParse({ html: '<p>hi</p>' }).success).toBe(true)
    expect(pdfRequestSchema.safeParse({ url: 'https://example.com' }).success).toBe(true)
    expect(pdfRequestSchema.safeParse({}).success).toBe(false)
  })

  it('validates margin as a CSS length', () => {
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { margin: '10mm' } }).success).toBe(true)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { margin: '10' } }).success).toBe(false)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { margin: '; drop' } }).success).toBe(false)
  })

  it('validates custom page dimensions in mm', () => {
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { width: 210, height: 297 } }).success).toBe(true)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { width: 5 } }).success).toBe(false)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { width: 9999 } }).success).toBe(false)
  })

  it('validates orientation, scale and pageRanges', () => {
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { orientation: 'landscape', scale: 1.5, pageRanges: '1-5, 8' } }).success).toBe(true)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { orientation: 'diagonal' } }).success).toBe(false)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { scale: 5 } }).success).toBe(false)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { pageRanges: 'delete all' } }).success).toBe(false)
  })

  it('caps header/footer template length', () => {
    const big = 'x'.repeat(10_001)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { displayHeaderFooter: true, headerTemplate: big } }).success).toBe(false)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { displayHeaderFooter: true, headerTemplate: '<span>ok</span>' } }).success).toBe(true)
  })

  it('rejects unsafe filenames', () => {
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { filename: '../../etc/passwd' } }).success).toBe(false)
    expect(pdfRequestSchema.safeParse({ html: 'x', options: { filename: 'invoice-0042' } }).success).toBe(true)
  })
})

describe('screenshotRequestSchema', () => {
  it('enforces viewport and quality bounds', () => {
    expect(screenshotRequestSchema.safeParse({ url: 'https://x.com', options: { width: 3840, height: 2160, format: 'jpeg', quality: 100 } }).success).toBe(true)
    expect(screenshotRequestSchema.safeParse({ url: 'https://x.com', options: { width: 99999 } }).success).toBe(false)
    expect(screenshotRequestSchema.safeParse({ url: 'https://x.com', options: { format: 'webp' } }).success).toBe(false)
    expect(screenshotRequestSchema.safeParse({ url: 'https://x.com', options: { quality: 5 } }).success).toBe(false)
  })
})

describe('billing schemas', () => {
  it('demo activation accepts only known plans', () => {
    expect(demoPdfSchema.safeParse({ html: '<p>x</p>' }).success).toBe(true)
    expect(demoPdfSchema.safeParse({ html: '' }).success).toBe(false)
    expect(razorpayOrderSchema.safeParse({ plan: 'FREE' }).success).toBe(false)
    expect(razorpayOrderSchema.safeParse({ plan: 'STARTER' }).success).toBe(true)
  })
})
