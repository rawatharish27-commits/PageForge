"use client"

import { useSyncExternalStore } from "react"
import { CodeBlock } from "@/components/code-block"

const subscribe = () => {
  // The origin never changes during a page session; no re-subscription needed.
  return () => {}
}

function getOriginSnapshot(): string {
  return window.location.origin
}

function getOriginServerSnapshot(): string | null {
  return null
}

/**
 * Code block whose example URLs use the live deployment origin, so every
 * snippet on the docs/dashboard is copy-paste runnable against this app.
 * The server passes a template containing {{ORIGIN}} markers; the marker is
 * substituted with window.location.origin (hydration-safe).
 */
export function OriginCodeBlock({
  codeTemplate,
  language = "bash",
  className,
  ariaLabel,
}: {
  codeTemplate: string
  language?: string
  className?: string
  ariaLabel?: string
}) {
  const origin = useSyncExternalStore(subscribe, getOriginSnapshot, getOriginServerSnapshot)

  if (origin === null) {
    return (
      <div
        className={`h-[120px] animate-pulse rounded-xl border border-zinc-800 bg-zinc-950 ${className || ""}`}
        aria-hidden
      />
    )
  }

  return (
    <CodeBlock
      code={codeTemplate.replaceAll("{{ORIGIN}}", origin)}
      language={language}
      className={className}
      ariaLabel={ariaLabel}
    />
  )
}
