"use client";

import Link from "next/link";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import { MobileNav } from "@/components/mobile-nav";
import { useAuthUser } from "@/components/use-auth-user";

const navLinks = [
  { href: "/documentation", label: "Docs" },
  { href: "/pricing", label: "Pricing" },
];

/**
 * Client-side header so every storefront page can be statically prerendered.
 * The server HTML renders the signed-out default; the real session state is
 * resolved from /api/auth/me after hydration.
 */
export function SiteHeader() {
  const { user } = useAuthUser();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200/70 bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950"
              >
                {l.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950"
                >
                  Dashboard
                </Link>
                <Link
                  href="/playground"
                  className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950"
                >
                  Playground
                </Link>
              </>
            ) : null}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="max-w-[220px] truncate text-sm text-zinc-500" title={user.email}>
                {user.email}
              </span>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
              >
                Get free API key
              </Link>
            </>
          )}
        </div>

        <MobileNav signedIn={!!user} />
      </div>
    </header>
  );
}
