import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BarChart3, FlaskConical, KeyRound, Zap } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getQuotaState, getDailyUsage } from "@/lib/usage";
import { getPlan, effectivePlan } from "@/lib/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KeysPanel, type KeyRow } from "@/components/keys-panel";

export const metadata: Metadata = {
  title: "Dashboard — usage, plan & API keys",
  description: "Manage your PageForge API keys and monitor monthly render usage.",
  robots: { index: false },
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");

  const [quota, daily, keys, recentEvents, orders] = await Promise.all([
    getQuotaState(user.id, user.plan),
    getDailyUsage(user.id, 14),
    db.apiKey.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, prefix: true, lastUsedAt: true, revokedAt: true, createdAt: true },
    }),
    db.usageEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { endpoint: true, status: true, bytes: true, durationMs: true, createdAt: true },
    }),
    db.razorpayOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, plan: true, amount: true, status: true, createdAt: true },
    }),
  ]);

  // Paid plans expire after 30 days — display the effective plan, never the
  // stale stored value.
  const plan = getPlan(effectivePlan(user.plan, user.planResetsAt));
  const activeKeys = keys.filter((k) => !k.revokedAt).length;
  const pct = Math.min(100, Math.round((quota.monthlyUsed / quota.monthlyLimit) * 100));
  const maxDaily = Math.max(1, ...daily.map((d) => d.renders));

  const keyRows: KeyRow[] = keys.map((k) => ({
    id: k.id,
    name: k.name,
    prefix: k.prefix,
    lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
    revokedAt: k.revokedAt ? k.revokedAt.toISOString() : null,
    createdAt: k.createdAt.toISOString(),
  }));

  return (
    <div className="bg-zinc-50 pb-16">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Dashboard</h1>
            <p className="mt-1 text-zinc-500">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-zinc-900 text-white hover:bg-zinc-900">{plan.name} plan</Badge>
            <Button asChild variant="outline" size="sm">
              <Link href="/playground">
                <FlaskConical className="h-4 w-4" /> Open playground
              </Link>
            </Button>
          </div>
        </div>

        {/* Plan + usage */}
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Zap className="h-4 w-4 text-emerald-600" /> Current plan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-zinc-900">{plan.name}</span>
                <span className="text-sm text-zinc-500">${plan.priceMonthly}/mo</span>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-zinc-600">Monthly usage</span>
                  <span className="font-medium text-zinc-900">
                    {quota.monthlyUsed.toLocaleString()} / {quota.monthlyLimit.toLocaleString()}
                  </span>
                </div>
                <Progress value={pct} aria-label={`Monthly usage ${pct}%`} />
                <p className="mt-2 text-xs text-zinc-500">
                  Resets on {quota.resetsAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
                  {quota.monthlyUsed >= quota.monthlyLimit
                    ? " Quota exhausted — upgrade on the pricing page to keep rendering."
                    : ""}
                </p>
              </div>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link href="/pricing">Change plan</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-emerald-600" /> Renders — last 14 days
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex h-28 items-end gap-1.5" aria-hidden>
                {daily.map((d) => (
                  <div key={d.date} className="group relative flex flex-1 flex-col items-center justify-end">
                    <div
                      className="w-full rounded-t bg-emerald-500/80 transition-colors group-hover:bg-emerald-600"
                      style={{ height: `${Math.max(4, (d.renders / maxDaily) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-xs text-zinc-400">
                <span>{daily[0]?.date.slice(5)}</span>
                <span>{daily[daily.length - 1]?.date.slice(5)}</span>
              </div>
              <table className="mt-4 w-full text-sm">
                <caption className="sr-only">Renders per day for the last 14 days</caption>
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                    <th className="py-1.5 pr-4 font-medium">Date</th>
                    <th className="py-1.5 pr-4 font-medium">Renders</th>
                  </tr>
                </thead>
                <tbody className="max-h-24">
                  {daily
                    .slice()
                    .reverse()
                    .slice(0, 7)
                    .map((d) => (
                      <tr key={d.date} className="border-b border-zinc-100 last:border-0">
                        <td className="py-1.5 pr-4 text-zinc-600">{d.date}</td>
                        <td className="py-1.5 pr-4 font-medium text-zinc-900">{d.renders}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-zinc-400">Showing the latest 7 of the last 14 days.</p>
            </CardContent>
          </Card>
        </div>

        {/* Keys */}
        <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <KeysPanel keys={keyRows} />
          <p className="mt-4 text-xs text-zinc-400">
            {activeKeys} active key{activeKeys === 1 ? "" : "s"} &middot; Full keys are shown once at
            creation; store them in an environment variable.
          </p>
        </div>

        {/* Billing history (real Razorpay orders only) */}
        {orders.length > 0 ? (
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-zinc-900">Billing history</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Razorpay orders from this account. Amounts in INR (paise shown as rupees).
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-sm">
                <thead className="bg-zinc-50 text-left">
                  <tr>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">Date</th>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">Plan</th>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">Amount</th>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2.5 text-zinc-500">
                        {o.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-zinc-900">{o.plan}</td>
                      <td className="px-4 py-2.5 text-zinc-700">
                        {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(o.amount / 100)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant="secondary"
                          className={
                            o.status === "PAID"
                              ? "bg-emerald-50 text-emerald-700"
                              : o.status === "FAILED"
                                ? "bg-red-50 text-red-700"
                                : "bg-zinc-100 text-zinc-600"
                          }
                        >
                          {o.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* Recent renders */}
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-zinc-900">Recent renders</h2>
          {recentEvents.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-8 text-center">
              <KeyRound className="mx-auto h-8 w-8 text-zinc-400" />
              <p className="mt-3 text-sm font-medium text-zinc-700">No renders yet</p>
              <p className="mt-1 text-sm text-zinc-500">
                Try the playground or send your first API request — usage appears here instantly.
              </p>
            </div>
          ) : (
            <div className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-zinc-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-zinc-50 text-left">
                  <tr>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">Endpoint</th>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">Status</th>
                    <th className="hidden px-4 py-2.5 font-medium text-zinc-500 sm:table-cell">Size</th>
                    <th className="hidden px-4 py-2.5 font-medium text-zinc-500 sm:table-cell">Duration</th>
                    <th className="px-4 py-2.5 font-medium text-zinc-500">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {recentEvents.map((ev, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5 font-mono text-xs text-zinc-700">
                        /{ev.endpoint === "demo_pdf" ? "demo/pdf" : `v1/${ev.endpoint}`}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant="secondary"
                          className={ev.status < 400 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}
                        >
                          {ev.status}
                        </Badge>
                      </td>
                      <td className="hidden px-4 py-2.5 text-zinc-500 sm:table-cell">{formatBytes(ev.bytes)}</td>
                      <td className="hidden px-4 py-2.5 text-zinc-500 sm:table-cell">{ev.durationMs} ms</td>
                      <td className="px-4 py-2.5 text-zinc-500">
                        {ev.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
