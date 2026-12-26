"use client"

import { useState } from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"

const baseLinks = [
  { href: "/documentation", label: "Docs" },
  { href: "/pricing", label: "Pricing" },
]

export function MobileNav({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="md:hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open ? (
        <nav
          className="absolute left-0 right-0 top-16 z-50 border-b border-zinc-200 bg-white p-4 shadow-lg"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1">
            {baseLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
              >
                {l.label}
              </Link>
            ))}
            {signedIn ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  Dashboard
                </Link>
                <Link
                  href="/playground"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  Playground
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="mt-1 inline-flex h-11 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800"
                >
                  Get free API key
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  )
}
