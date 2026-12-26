"use client";

import Link from "next/link";
import {
  ArrowRight,
  Braces,
  Camera,
  CreditCard,
  FileText,
  KeyRound,
  Activity,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DemoWidget } from "@/components/demo-widget";
import { FaqSection } from "@/components/faq-section";
import { PricingCards } from "@/components/pricing-cards";
import { OriginCodeBlock } from "@/components/origin-code-block";
import { FEATURES } from "@/lib/content";
import { useAuthUser } from "@/components/use-auth-user";

const FEATURE_ICONS: Record<string, LucideIcon> = {
  FileText,
  Camera,
  Braces,
  Activity,
  CreditCard,
  Terminal,
};

export default function LandingPage() {
  const { user } = useAuthUser();

  return (
    <>
      {/* Hero */}
      <section className="bg-zinc-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Badge variant="outline" className="border-white/20 bg-white/5 text-zinc-200">
                <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                100 free renders every month
              </Badge>
              <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1]">
                HTML to PDF &amp; URL screenshots —{" "}
                <span className="text-emerald-400">one API call.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-zinc-400">
                PageForge renders invoices, reports and web pages with real headless Chromium.
                POST your HTML or URL, get back pixel-perfect PDFs and screenshots — no SDK, no
                servers to manage.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {user ? (
                  <Button asChild size="lg" className="bg-white text-zinc-900 hover:bg-zinc-200">
                    <Link href="/dashboard">
                      Open dashboard <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="lg" className="bg-white text-zinc-900 hover:bg-zinc-200">
                    <Link href="/signup">
                      <KeyRound className="h-4 w-4" /> Get free API key
                    </Link>
                  </Button>
                )}
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  <Link href="/documentation">Read the docs</Link>
                </Button>
              </div>
              <p className="mt-4 text-sm text-zinc-500">
                No credit card required &middot; Renders in ~1 second &middot; A4 &amp; Letter
              </p>
            </div>

            <div className="space-y-3">
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example converting HTML to PDF"
                codeTemplate={`curl -X POST {{ORIGIN}}/api/v1/pdf \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Invoice #0042</h1><p>Total due: $11.80</p>",
    "options": { "pageSize": "A4", "margin": "12mm" }
  }' \\
  --output invoice.pdf`}
              />
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example taking a URL screenshot"
                codeTemplate={`# or capture a screenshot of any public page
curl -X POST {{ORIGIN}}/api/v1/screenshot \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com", "options": {"width": 1280, "fullPage": true}}' \\
  --output shot.png`}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live demo */}
      <section className="border-b border-zinc-200 bg-white py-16 sm:py-20" aria-labelledby="demo-heading">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 id="demo-heading" className="text-center text-3xl font-bold tracking-tight text-zinc-900">
            See it render before you sign up
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-zinc-500">
            Edit the sample invoice below and hit Render PDF. It runs through the exact same
            headless-Chromium pipeline the paid API uses.
          </p>
          <div className="mt-8">
            <DemoWidget />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="bg-zinc-50 py-16 sm:py-20" aria-labelledby="features-heading">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="features-heading" className="text-center text-3xl font-bold tracking-tight text-zinc-900">
            Built for documents that matter
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-zinc-500">
            Invoices, shipping labels, weekly reports, certificate PDFs, page previews — if it can
            be HTML, PageForge can render it.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = FEATURE_ICONS[f.icon] || FileText;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-semibold text-zinc-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">{f.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="bg-white py-16 sm:py-20" aria-labelledby="pricing-heading">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="pricing-heading" className="text-center text-3xl font-bold tracking-tight text-zinc-900">
            Simple, usage-based pricing
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-zinc-500">
            Start free. Upgrade when your render count does. Every plan includes both endpoints.
          </p>
          <div className="mt-10">
            <PricingCards authenticated={!!user} linkOnly />
          </div>
          <p className="mt-6 text-center text-sm text-zinc-500">
            Compare every limit on the{" "}
            <Link href="/pricing" className="font-medium text-zinc-900 underline underline-offset-4">
              full pricing page
            </Link>
            .
          </p>
        </div>
      </section>

      <div className="bg-zinc-50">
        <FaqSection />
      </div>

      {/* Final CTA */}
      <section className="bg-zinc-950 py-16 text-center sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            Your first 100 renders are free
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-zinc-400">
            Create an API key, paste two lines of curl, and start converting documents today.
          </p>
          <Button asChild size="lg" className="mt-8 bg-white text-zinc-900 hover:bg-zinc-200">
            <Link href={user ? "/dashboard" : "/signup"}>
              {user ? "Go to dashboard" : "Get free API key"} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
