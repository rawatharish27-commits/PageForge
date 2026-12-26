"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { LogOut } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

export function SignOutButton() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [busy, setBusy] = useState(false)

  async function handleSignOut() {
    setBusy(true)
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" })
      if (!res.ok) throw new Error("Logout failed")
      startTransition(() => {
        router.push("/")
        router.refresh()
      })
      toast.success("Signed out")
    } catch {
      toast.error("Could not sign out. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleSignOut}
      disabled={busy || pending}
      aria-label="Sign out"
    >
      <LogOut className="h-4 w-4" />
      Sign out
    </Button>
  )
}
