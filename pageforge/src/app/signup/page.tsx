import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Create your account — free HTML to PDF API key",
  description:
    "Sign up for PageForge API and get 100 free HTML to PDF / screenshot renders every month. No credit card required.",
  alternates: { canonical: "/signup" },
};

export default function SignupPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-zinc-50 px-4 py-16">
      <Suspense>
        <AuthForm mode="signup" />
      </Suspense>
    </div>
  );
}
