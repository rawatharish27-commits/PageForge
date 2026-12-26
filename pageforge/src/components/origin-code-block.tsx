"use client"

import { useEffect, useState } from "react"
import { CodeBlock } from "@/components/code-block"

/**
 * Code block whose example URLs use the live deployment origin, so every
 * snippet on the docs/dashboard is copy-paste runnable against this app.
 *
 * Server/prerender: uses NEXT_PUBLIC_SITE_URL (falls back to a placeholder)
 * so the HTML already contains a runnable snippet — good for SEO and no-JS
 * readers. After mount, the client swaps in window.location.origin.
 * (useState+useEffect is used deliberately: the useSyncExternalStore
 * server→client snapshot resync proved unreliable under React 19/Next 16 dev.)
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
  const [origin, setOrigin] = useState<string>(
    process.env.NEXT_PUBLIC_SITE_URL || "https://your-pageforge-domain",
  )

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  return (
    <CodeBlock
      code={codeTemplate.replaceAll("{{ORIGIN}}", origin)}
      language={language}
      className={className}
      ariaLabel={ariaLabel}
    />
  )
}
