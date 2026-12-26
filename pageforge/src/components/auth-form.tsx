"use client"

import { useState, useEffect, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuthUser } from "@/components/use-auth-user"

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get("next") || "/dashboard"
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Static pages can no longer redirect server-side; if the visitor is already
  // signed in, send them straight to the dashboard after hydration.
  const { user: existingUser, loading: authLoading } = useAuthUser()
  useEffect(() => {
    if (!authLoading && existingUser) router.replace(nextPath)
  }, [authLoading, existingUser, router, nextPath])

  const isSignup = mode === "signup"

  function validate(): string | null {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Enter a valid email address."
    if (isSignup && password.length < 8) return "Password must be at least 8 characters."
    if (!password) return "Password is required."
    return null
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setLoading(true)
    try {
      const res = await fetch(isSignup ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error?.message || "Something went wrong. Try again.")
        return
      }
      toast.success(isSignup ? "Account created — welcome to PageForge!" : "Signed in")
      router.push(nextPath)
      router.refresh()
    } catch {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{isSignup ? "Create your account" : "Welcome back"}</CardTitle>
        <CardDescription>
          {isSignup
            ? "Free plan includes 100 renders per month. No credit card required."
            : "Sign in to manage keys, view usage and open the playground."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {isSignup ? (
                <span className="text-xs text-zinc-500">Minimum 8 characters</span>
              ) : null}
            </div>
            <Input
              id="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder={isSignup ? "At least 8 characters" : "Your password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isSignup ? "Create account" : "Sign in"}
          </Button>

          <p className="text-center text-sm text-zinc-500">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-zinc-900 underline underline-offset-4">
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to PageForge?{" "}
                <Link href="/signup" className="font-medium text-zinc-900 underline underline-offset-4">
                  Create a free account
                </Link>
              </>
            )}
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
