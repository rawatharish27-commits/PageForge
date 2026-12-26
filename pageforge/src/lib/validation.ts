import { z } from 'zod'

export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

export const createKeySchema = z.object({
  name: z.string().trim().min(1, 'Key name is required.').max(64, 'Key name is too long.'),
})

const cssLength = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+)?(mm|cm|in|px|pt|pc)$/, 'margin must be a CSS length like 10mm, 0.5in, 24px')

const pdfFilename = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9._-]+$/, 'filename may contain letters, numbers, dot, dash, underscore only')

// Chromium print header/footer templates are HTML snippets. They are rendered
// inside the same sandboxed print context as the document body.
const printTemplate = z.string().max(10_000, 'template is limited to 10,000 characters')

const pageRanges = z
  .string()
  .trim()
  .regex(/^[\d]+([\-,][\d]+)?(,\s*\d+([\-,]\d+)?)*$/, 'pageRanges must look like "1-5, 8, 11-13"')

export const pdfRequestSchema = z
  .object({
    html: z.string().min(1).optional(),
    url: z.string().min(1).optional(),
    options: z
      .object({
        pageSize: z.enum(['A4', 'Letter']).optional(),
        // Custom page dimensions in mm — override pageSize when provided.
        width: z.number().min(10).max(2000).optional(),
        height: z.number().min(10).max(2000).optional(),
        orientation: z.enum(['portrait', 'landscape']).optional(),
        margin: cssLength.optional(),
        filename: pdfFilename.optional(),
        displayHeaderFooter: z.boolean().optional(),
        headerTemplate: printTemplate.optional(),
        footerTemplate: printTemplate.optional(),
        pageRanges: pageRanges.optional(),
        scale: z.number().min(0.1).max(2).optional(),
      })
      .optional(),
  })
  .refine((d) => Boolean(d.html || d.url), { message: 'provide either html or url' })

export const screenshotRequestSchema = z.object({
  url: z.string().min(1, 'url is required'),
  options: z
    .object({
      width: z.number().int().min(16).max(3840).optional(),
      height: z.number().int().min(16).max(2160).optional(),
      format: z.enum(['png', 'jpeg']).optional(),
      fullPage: z.boolean().optional(),
      quality: z.number().int().min(10).max(100).optional(),
    })
    .optional(),
})

export const demoPdfSchema = z.object({
  html: z.string().min(1, 'html is required').max(200_000, 'demo html is limited to 200,000 characters'),
})

export const demoActivateSchema = z.object({
  plan: z.enum(['FREE', 'STARTER', 'GROWTH', 'SCALE']),
})

export const razorpayOrderSchema = z.object({
  plan: z.enum(['STARTER', 'GROWTH', 'SCALE']),
})

export const razorpayVerifySchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().min(1),
})
