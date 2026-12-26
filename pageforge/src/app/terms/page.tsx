import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that govern your use of the PageForge API.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-4xl font-bold tracking-tight text-zinc-900">Terms of Service</h1>
        <p className="mt-2 text-sm text-zinc-500">Last updated: December 26, 2026</p>

        <div className="mt-10 space-y-8 text-zinc-600">
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">1. The service</h2>
            <p className="mt-3">
              PageForge provides an HTTP API that converts HTML documents and public URLs into PDF
              files and screenshots. Free accounts receive 100 renders per month; paid plans
              receive the monthly render allowance described on the pricing page. Renders are
              counted when the API responds successfully (HTTP 2xx); failed requests are not
              counted.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">2. Acceptable use</h2>
            <p className="mt-3">
              You may not use PageForge to render content that is illegal, to attack internal
              networks (the service blocks private and metadata addresses), to bypass rate limits,
              or to resell raw rendering capacity without a written agreement. Rate limits are
              enforced per API key and per IP for the public demo.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">3. API keys</h2>
            <p className="mt-3">
              You are responsible for keeping your keys secret. Keys are shown once at creation and
              stored only as hashes. Revoked keys stop working immediately, and you can rotate them
              at any time from the dashboard.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">4. Billing and demo mode</h2>
            <p className="mt-3">
              Paid plans are billed monthly through Razorpay. In this deployment, Razorpay runs in
              TEST configuration and plan changes made with the &ldquo;Activate (demo)&rdquo;
              button collect no payment and grant no refund rights — they exist purely to evaluate
              the product. Real payments require owner approval and completed Razorpay KYC.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">5. Availability</h2>
            <p className="mt-3">
              We target 99.9% monthly uptime for paid plans and publish no SLA for the free tier.
              Renders are capped at 30 seconds and request bodies at 2 MB. Features may evolve; we
              will keep the documented endpoints backward compatible.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">6. Termination</h2>
            <p className="mt-3">
              You can stop using the service at any time by revoking your keys. We may suspend
              accounts that violate these terms, with notice where practical.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
