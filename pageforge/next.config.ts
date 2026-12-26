import type { NextConfig } from "next";

// Security headers applied to every response. CSP keeps Next.js inline
// bootstrap scripts working ('unsafe-inline' for scripts/styles) while
// locking down frames, objects and outbound connections. Razorpay checkout
// origins are allowed so the billing flow keeps functioning.
// NOTE: 'unsafe-eval' is required by React DEV mode (HMR/fast-refresh) and is
// only ever present in development — production builds never receive it.
const isDev = process.env.NODE_ENV !== "production";
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://api.razorpay.com",
      "frame-src https://api.razorpay.com https://checkout.razorpay.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // Self-contained server output for ZCode Sites deployment (standalone traces
  // the exact production node_modules the server needs).
  output: "standalone",
  // Playwright and Prisma must stay outside the bundler (dynamic requires,
  // native bindings, browser binaries).
  serverExternalPackages: ["playwright", "playwright-core", "@prisma/client", "prisma"],
  // Accept any Host header (the preview gateway rewrites Host).
  allowedDevOrigins: ["**"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    // This folder is its own workspace root (it has its own lockfile).
    root: __dirname,
  },
};

export default nextConfig;
