"use client"

import { useState } from "react"
import { Loader2, LockKeyhole, ShieldAlert, ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

interface Stats {
  totals: {
    users: number
    keys: number
    activeKeys: number
    rendersThisMonth: number
    totalRenders: number
    paidOrders: number
    failedPayments: number
    revenueInr: number
    revenueUsd: number
  }
  planDistribution: { plan: string; users: number }[]
  payments: { gateway: string; mode: string; note: string }
  recentSignups: { id: string; email: string; plan: string; createdAt: string }[]
  recentEvents: { endpoint: string; status: number; bytes: number; durationMs: number; createdAt: string }[]
}

export default function AdminPage() {
  const [token, setToken] = useState("")
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function fetchStats(t: string) {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/stats", { headers: { "x-admin-token": t } })
      const data = await res.json()
      if (!res.ok) {
        setStats(null)
        setError(data?.error?.message || "Unauthorized.")
        sessionStorage.removeItem("pf_admin_token")
        return
      }
      setStats(data as Stats)
      sessionStorage.setItem("pf_admin_token", t)
    } catch {
      setError("Network error. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-zinc-50 pb-16">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <header className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900">
            <LockKeyhole className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Admin console</h1>
            <p className="text-zinc-500">Protected by ADMIN_TOKEN (env) — not linked from public navigation.</p>
          </div>
        </header>

        {!stats ? (
          <Card className="mx-auto mt-12 max-w-md">
            <CardContent className="p-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  fetchStats(token)
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="admin-token">Admin token</Label>
                  <Input
                    id="admin-token"
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Value of ADMIN_TOKEN env var"
                    autoComplete="off"
                  />
                </div>
                {error ? (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                    {error}
                  </p>
                ) : null}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Unlock console
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {stats ? (
          <div className="mt-8 space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Users", value: stats.totals.users.toLocaleString() },
                { label: "API keys (active)", value: `${stats.totals.activeKeys} / ${stats.totals.keys}` },
                { label: "Renders this month", value: stats.totals.rendersThisMonth.toLocaleString() },
                { label: "Verified revenue", value: `$${stats.totals.revenueUsd.toFixed(2)} (\u20B9${stats.totals.revenueInr.toFixed(0)})` },
                { label: "Paid orders", value: stats.totals.paidOrders.toLocaleString() },
                { label: "Failed payments", value: stats.totals.failedPayments.toLocaleString() },
                { label: "Total renders", value: stats.totals.totalRenders.toLocaleString() },
                { label: "Free / paid users", value: `${stats.planDistribution.find((p) => p.plan === "FREE")?.users ?? 0} / ${stats.planDistribution.filter((p) => p.plan !== "FREE").reduce((acc, p) => acc + p.users, 0)}` },
              ].map((s) => (
                <Card key={s.label}>
                  <CardContent className="p-6">
                    <p className="text-sm text-zinc-500">{s.label}</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-900">{s.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-start gap-2 text-sm text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>Real payments: requires owner approval &amp; Razorpay KYC.</strong>{" "}
                  {stats.payments.note}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-zinc-900">Plan distribution</h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {stats.planDistribution.length === 0 ? (
                  <p className="text-sm text-zinc-500">No users yet.</p>
                ) : (
                  stats.planDistribution.map((p) => (
                    <div key={p.plan} className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                      <p className="text-sm font-medium text-zinc-900">{p.plan}</p>
                      <p className="text-2xl font-bold tracking-tight text-zinc-900">{p.users}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold text-zinc-900">Recent signups</h2>
                {stats.recentSignups.length === 0 ? (
                  <p className="mt-4 text-sm text-zinc-500">No signups yet.</p>
                ) : (
                  <div className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-zinc-200">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-zinc-50 text-left">
                        <tr>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">Email</th>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">Plan</th>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {stats.recentSignups.map((u) => (
                          <tr key={u.id}>
                            <td className="max-w-[220px] truncate px-4 py-2.5 text-zinc-900" title={u.email}>
                              {u.email}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge variant="secondary">{u.plan}</Badge>
                            </td>
                            <td className="px-4 py-2.5 text-zinc-500">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold text-zinc-900">Recent renders</h2>
                {stats.recentEvents.length === 0 ? (
                  <p className="mt-4 text-sm text-zinc-500">No renders yet.</p>
                ) : (
                  <div className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-zinc-200">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-zinc-50 text-left">
                        <tr>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">Endpoint</th>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">Status</th>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">Bytes</th>
                          <th className="px-4 py-2.5 font-medium text-zinc-500">When</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {stats.recentEvents.map((ev, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2.5 font-mono text-xs text-zinc-700">/{ev.endpoint}</td>
                            <td className="px-4 py-2.5">
                              <Badge
                                variant="secondary"
                                className={ev.status < 400 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}
                              >
                                {ev.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-zinc-500">{ev.bytes}</td>
                            <td className="px-4 py-2.5 text-zinc-500">
                              {new Date(ev.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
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
        ) : null}
      </div>
    </div>
  )
}
