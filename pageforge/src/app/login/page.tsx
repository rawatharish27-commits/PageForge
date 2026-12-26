import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign in — PageForge API dashboard",
  description: "Sign in to manage your API keys, monitor render usage and open the playground.",
  alternates: { canonical: "/login" },
};

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-zinc-50 px-4 py-16">
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </div>
  );
}
