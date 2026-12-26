import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PricingCards, DemoBillingNotice } from "@/components/pricing-cards";
import { FaqSection } from "@/components/faq-section";
import { demoBillingEnabled, razorpayConfigured } from "@/lib/plans";

// Billing flags depend on per-deployment env vars — always render fresh.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing — free HTML to PDF API plans",
  description:
    "PageForge API pricing: Free (100 renders/mo), Starter $9 (1,000/mo), Growth $24 (5,000/mo), Scale $49 (20,000/mo). Usage-based pricing for the HTML to PDF and screenshot API.",
  alternates: { canonical: "/pricing" },
};

const COMPARISON: { feature: string; free: string | boolean; starter: string | boolean; growth: string | boolean; scale: string | boolean }[] = [
  { feature: "Monthly renders", free: "100", starter: "1,000", growth: "5,000", scale: "20,000" },
  { feature: "HTML to PDF", free: true, starter: true, growth: true, scale: true },
  { feature: "URL to PDF", free: true, starter: true, growth: true, scale: true },
  { feature: "URL screenshots (PNG/JPEG)", free: true, starter: true, growth: true, scale: true },
  { feature: "A4 / Letter / custom margins", free: true, starter: true, growth: true, scale: true },
  { feature: "Request body limit", free: "2 MB", starter: "2 MB", growth: "2 MB", scale: "2 MB" },
  { feature: "Rate limit (per key)", free: "10 req/min", starter: "20 req/min", growth: "60 req/min", scale: "120 req/min" },
  { feature: "Template variables", free: false, starter: true, growth: true, scale: true },
  { feature: "Priority render queue", free: false, starter: false, growth: true, scale: true },
  { feature: "Uptime target", free: "—", starter: "99.5%", growth: "99.9%", scale: "99.9%" },
  { feature: "Support", free: "Community", starter: "Email", growth: "Email < 24h", scale: "Priority" },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="h-4 w-4 text-emerald-600" aria-label="Included" />;
  if (value === false) return <Minus className="h-4 w-4 text-zinc-300" aria-label="Not included" />;
  return <span className="text-sm text-zinc-700">{value}</span>;
}

export default function PricingPage() {
  const demoBilling = demoBillingEnabled();
  const razorpayReady = razorpayConfigured();

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <header className="text-center">
          <p className="font-mono text-sm text-emerald-700">Pricing</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-zinc-900">
            Pay for renders, nothing else
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-zinc-600">
            Every plan includes both <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">/v1/pdf</code>{" "}
            and <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">/v1/screenshot</code>.
            Failed renders (4xx/5xx responses) are never counted.
          </p>
        </header>

        <div className="mt-12">
          <PricingCards demoBilling={demoBilling} razorpayReady={razorpayReady} />
          {demoBilling ? <DemoBillingNotice /> : null}
        </div>

        {/* Comparison table */}
        <div className="mt-16">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Compare plans</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-zinc-50">
                  <TableHead className="font-semibold">Feature</TableHead>
                  <TableHead className="text-center font-semibold">Free</TableHead>
                  <TableHead className="text-center font-semibold">Starter</TableHead>
                  <TableHead className="text-center font-semibold">Growth</TableHead>
                  <TableHead className="text-center font-semibold">Scale</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {COMPARISON.map((row) => (
                  <TableRow key={row.feature}>
                    <TableCell className="text-sm font-medium text-zinc-900">{row.feature}</TableCell>
                    <TableCell className="text-center"><Cell value={row.free} /></TableCell>
                    <TableCell className="text-center"><Cell value={row.starter} /></TableCell>
                    <TableCell className="text-center"><Cell value={row.growth} /></TableCell>
                    <TableCell className="text-center"><Cell value={row.scale} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <div className="bg-zinc-50">
        <FaqSection />
      </div>
    </div>
  );
}
