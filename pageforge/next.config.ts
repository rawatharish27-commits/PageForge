import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server output for ZCode Sites deployment (standalone traces
  // the exact production node_modules the server needs).
  output: "standalone",
  // Playwright and Prisma must stay outside the bundler (dynamic requires,
  // native bindings, browser binaries).
  serverExternalPackages: ["playwright", "playwright-core", "@prisma/client", "prisma"],
  // Accept any Host header (the preview gateway rewrites Host).
  allowedDevOrigins: ["**"],
  turbopack: {
    // This folder is its own workspace root (it has its own lockfile).
    root: __dirname,
  },
};

export default nextConfig;
