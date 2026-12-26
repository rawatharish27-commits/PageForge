"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useAuthUser } from "@/components/use-auth-user"
import { Check, Loader2, ShieldAlert } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PLANS, type PlanId } from "@/lib/plans"
import { cn } from "@/lib/utils"

const PLAN_ORDER: PlanId[] = ["FREE", "STARTER", "GROWTH", "SCALE"]

interface RazorpayCheckout {
  open: () => void
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true)
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

function PlanCard({
  planId,
  currentPlan,
  busyPlan,
  onDemoActivate,
  onRazorpay,
  linkOnly,
  highlighted,
  checkoutUnavailable,
}: {
  planId: PlanId
  currentPlan?: string
  busyPlan?: PlanId | null
  onDemoActivate?: (plan: PlanId) => void
  onRazorpay?: (plan: PlanId) => void
  linkOnly?: boolean
  highlighted?: boolean
  checkoutUnavailable?: boolean
}) {
  const plan = PLANS[planId]
  const isCurrent = currentPlan === planId

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm",
        highlighted ? "border-zinc-900 shadow-md" : "border-zinc-200",
      )}
    >
      {highlighted ? (
        <Badge className="absolute -top-3 left-6 bg-zinc-900 text-white hover:bg-zinc-900">
          Most popular
        </Badge>
      ) : null}
      <h3 className="text-lg font-semibold text-zinc-900">{plan.name}</h3>
      <p className="mt-1 text-sm text-zinc-500">{plan.blurb}</p>
      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight text-zinc-900">${plan.priceMonthly}</span>
        <span className="text-sm text-zinc-500">/month</span>
      </div>
      <p className="mt-1 text-sm font-medium text-emerald-700">{plan.monthlyRenders.toLocaleString()} renders / month</p>
      <ul className="mt-5 flex-1 space-y-2.5">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-zinc-600">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            {f}
          </li>
        ))}
      </ul>

      <div className="mt-6 space-y-2">
        {linkOnly ? (
          <Button asChild className="w-full">
            <a href={planId === "FREE" ? "/signup" : "/pricing"}>
              {planId === "FREE" ? "Get free API key" : `Choose ${plan.name}`}
            </a>
          </Button>
        ) : checkoutUnavailable && planId !== "FREE" ? (
          <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-center text-xs text-zinc-500">
            Checkout is being configured on this deployment — upgrades open soon.
          </p>
        ) : (
          <>
            {onDemoActivate ? (
              <Button
                className="w-full"
                disabled={isCurrent || busyPlan === planId}
                onClick={() => onDemoActivate(planId)}
              >
                {busyPlan === planId ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isCurrent ? "Current plan" : "Activate (demo)"}
              </Button>
            ) : null}
            {onRazorpay && planId !== "FREE" ? (
              <Button variant="outline" className="w-full" disabled={busyPlan === planId} onClick={() => onRazorpay(planId)}>
                Pay with Razorpay (TEST)
              </Button>
            ) : null}
            {!onDemoActivate && !onRazorpay && planId === "FREE" ? (
              <Button asChild className="w-full">
                <a href="/signup">Get free API key</a>
              </Button>
            ) : null}
            {isCurrent && onDemoActivate ? (
              <p className="text-center text-xs text-zinc-400">DEMO — no payment involved</p>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

export function PricingCards({
  currentPlan,
  authenticated,
  linkOnly = false,
  highlightedPlan = "GROWTH",
  demoBilling,
  razorpayReady,
}: {
  currentPlan?: string
  authenticated?: boolean
  linkOnly?: boolean
  highlightedPlan?: PlanId
  /** Whether demo plan activation is enabled on this deployment. */
  demoBilling?: boolean
  /** Whether Razorpay checkout is configured on this deployment. */
  razorpayReady?: boolean
}) {
  const router = useRouter()
  const { user } = useAuthUser()
  // When the caller cannot know the session (static pages), auto-detect it.
  const isAuthed = authenticated ?? !!user
  const effectivePlan = currentPlan ?? user?.plan
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null)

  async function demoActivate(plan: PlanId) {
    if (!isAuthed) {
      router.push(`/login?next=/pricing`)
      return
    }
    setBusyPlan(plan)
    try {
      const res = await fetch("/api/billing/demo-activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data?.error?.message || "Could not activate the demo plan.")
        return
      }
      toast.success(`DEMO — no payment: switched to ${plan}.`, {
        description: "Demo plans are for testing only; no payment was collected.",
      })
      router.refresh()
    } catch {
      toast.error("Network error. Try again.")
    } finally {
      setBusyPlan(null)
    }
  }

  async function payWithRazorpay(plan: PlanId) {
    if (!isAuthed) {
      router.push(`/login?next=/pricing`)
      return
    }
    setBusyPlan(plan)
    try {
      const res = await fetch("/api/billing/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 503) {
          toast.error("Razorpay is not configured (owner approval + KYC pending).", {
            description: 'Use the "Activate (demo)" button to switch plans without payment.',
          })
        } else {
          toast.error(data?.error?.message || "Could not start Razorpay checkout.")
        }
        return
      }

      const loaded = await loadRazorpayScript()
      if (!loaded || !window.Razorpay) {
        toast.error("Could not load Razorpay checkout.")
        return
      }
      const checkout = new window.Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: "PageForge API",
        description: `${plan} plan — monthly`,
        theme: { color: "#09090b" },
        handler: async (response: Record<string, string>) => {
          const verifyRes = await fetch("/api/billing/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            }),
          })
          const verifyData = await verifyRes.json()
          if (verifyRes.ok) {
            toast.success("Payment verified — plan activated.")
            router.refresh()
          } else {
            toast.error(verifyData?.error?.message || "Payment verification failed.")
          }
        },
      })
      checkout.open()
    } catch {
      toast.error("Network error. Try again.")
    } finally {
      setBusyPlan(null)
    }
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {PLAN_ORDER.map((id) => (
        <PlanCard
          key={id}
          planId={id}
          currentPlan={effectivePlan}
          busyPlan={busyPlan}
          onDemoActivate={linkOnly || !demoBilling ? undefined : demoActivate}
          onRazorpay={linkOnly || !razorpayReady ? undefined : payWithRazorpay}
          linkOnly={linkOnly}
          highlighted={id === highlightedPlan}
          checkoutUnavailable={!!isAuthed && !linkOnly && !demoBilling && !razorpayReady}
        />
      ))}
    </div>
  )
}

export function DemoBillingNotice() {
  return (
    <div className="mt-8 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <p className="text-sm text-amber-900">
        <strong>Activate (demo)</strong> switches your plan instantly without payment — it exists because
        Razorpay TEST keys are not configured in this deployment. Real payments require owner approval
        and completed Razorpay KYC.
      </p>
    </div>
  )
}
