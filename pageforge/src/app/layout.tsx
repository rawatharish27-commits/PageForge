import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PageForge API — HTML to PDF & URL Screenshot API",
    template: "%s | PageForge API",
  },
  description:
    "Developer-first HTML to PDF API and URL to screenshot API. One POST request renders pixel-perfect PDFs or PNG/JPEG screenshots from any HTML or URL. 100 free renders per month.",
  keywords: [
    "html to pdf api",
    "url to pdf api",
    "screenshot api",
    "pdf generation api",
    "url to screenshot",
    "headless chrome api",
    "pdf api",
  ],
  authors: [{ name: "PageForge" }],
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "PageForge API — HTML to PDF & URL Screenshot API",
    description:
      "Convert HTML to PDF or take pixel-perfect URL screenshots with one API call. 100 free renders/month, no credit card required.",
    url: siteUrl,
    siteName: "PageForge API",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PageForge API — HTML to PDF & URL Screenshot API",
    description:
      "Convert HTML to PDF or capture URL screenshots with one API call. 100 free renders/month.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen flex flex-col antialiased bg-background text-foreground`}
      >
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <Toaster />
      </body>
    </html>
  );
}
