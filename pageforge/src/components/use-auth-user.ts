"use client"

import { useEffect, useState } from "react"

export interface AuthUser {
  id: string
  email: string
  plan: string
}

/**
 * Client-side session state for static pages. The server-rendered HTML always
 * shows the signed-out default (so pages stay statically prerendered); after
 * hydration this hook resolves the real session from /api/auth/me.
 */
export function useAuthUser(): { user: AuthUser | null; loading: boolean } {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive) setUser(data?.user ?? null)
      })
      .catch(() => {
        if (alive) setUser(null)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  return { user, loading }
}
