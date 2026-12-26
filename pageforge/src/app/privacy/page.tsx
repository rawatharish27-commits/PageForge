import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How PageForge handles your data, API keys and rendered documents.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-4xl font-bold tracking-tight text-zinc-900">Privacy Policy</h1>
        <p className="mt-2 text-sm text-zinc-500">Last updated: December 26, 2026</p>

        <div className="mt-10 space-y-8 text-zinc-600">
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">What we store</h2>
            <p className="mt-3">
              PageForge stores your email address, a bcrypt hash of your password, your plan,
              API keys (SHA-256 hashed — the raw key is never persisted) and metadata about each
              render: endpoint, HTTP status, output byte size, duration and timestamp. We do not
              store rendered documents: PDFs and screenshots exist only for the lifetime of the
              HTTP response.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">What we log</h2>
            <p className="mt-3">
              Usage events are retained to enforce quotas, show your usage charts and prevent
              abuse. They contain no document content and no full API keys. IP addresses are used
              transiently for rate limiting the public demo endpoint.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">Your documents</h2>
            <p className="mt-3">
              Render jobs run in an isolated browser context that is destroyed after each request.
              We never share rendered output with third parties. URL-based renders are restricted
              to public internet addresses.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">Deletion</h2>
            <p className="mt-3">
              You can revoke API keys at any time from the dashboard. To delete your account and
              its usage history entirely, contact support from your account email address and we
              will remove the record within 30 days.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-zinc-900">Changes</h2>
            <p className="mt-3">
              If this policy changes materially, signed-in users will be notified by email before
              the change takes effect.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
