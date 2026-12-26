import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Create your account — free HTML to PDF API key",
  description:
    "Sign up for PageForge API and get 100 free HTML to PDF / screenshot renders every month. No credit card required.",
  alternates: { canonical: "/signup" },
};

export default async function SignupPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-zinc-50 px-4 py-16">
      <Suspense>
        <AuthForm mode="signup" />
      </Suspense>
    </div>
  );
}
