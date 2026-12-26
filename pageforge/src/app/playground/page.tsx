import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { PlaygroundWidget } from "@/components/playground-widget";

export const metadata: Metadata = {
  title: "Playground — render HTML to PDF in your browser",
  description:
    "Paste HTML, hit render, download the PDF. The PageForge playground runs your markup through the production render pipeline using your own API key.",
  robots: { index: false },
};

export default async function PlaygroundPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/playground");

  const activeKeys = await db.apiKey.count({ where: { userId: user.id, revokedAt: null } });

  return (
    <div className="bg-zinc-50 pb-16">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Playground</h1>
          <p className="mt-1 text-zinc-500">
            Paste HTML, press Render, download the PDF. Same pipeline as{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">POST /v1/pdf</code>.
          </p>
        </header>
        <div className="mt-8">
          <PlaygroundWidget hasKeys={activeKeys > 0} />
        </div>
      </div>
    </div>
  );
}
