"use client"

import { useEffect } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
          <AlertTriangle className="h-6 w-6 text-amber-600" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-zinc-900">Something went wrong</h1>
        <p className="mt-2 text-zinc-500">
          An unexpected error occurred while loading this page. It has been logged — you can retry
          safely.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-xs text-zinc-400">ref: {error.digest}</p>
        ) : null}
        <Button onClick={reset} className="mt-6">
          Try again
        </Button>
      </div>
    </div>
  )
}
