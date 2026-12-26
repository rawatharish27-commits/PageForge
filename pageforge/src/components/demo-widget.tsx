"use client"

import { useRef, useState } from "react"
import { ExternalLink, Download, Loader2, FileText } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { SAMPLE_HTML } from "@/lib/sample-html"

export function DemoWidget() {
  const [html, setHtml] = useState(SAMPLE_HTML)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ url: string; bytes: number } | null>(null)
  const urlRef = useRef<string | null>(null)

  function trackBlob(blob: Blob) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = URL.createObjectURL(blob)
    urlRef.current = url
    setResult({ url, bytes: blob.size })
    return url
  }

  async function renderPdf() {
    if (!html.trim()) {
      toast.error("Add some HTML to render.")
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch("/api/demo/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html }),
      })
      if (!res.ok) {
        let message = `Demo render failed (${res.status})`
        try {
          const data = await res.json()
          if (data?.error?.message) message = data.error.message
        } catch {
          /* non-JSON error */
        }
        toast.error(message)
        return
      }
      const blob = await res.blob()
      const url = trackBlob(blob)
      window.open(url, "_blank", "noopener")
      toast.success("PDF rendered — opened in a new tab")
    } catch {
      toast.error("Network error while rendering. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-5 py-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-emerald-600" />
          <span className="text-sm font-medium text-zinc-900">Live demo — try the render API</span>
        </div>
        <span className="font-mono text-xs text-zinc-400">POST /api/demo/pdf</span>
      </div>
      <div className="space-y-4 p-5">
        <Textarea
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          spellCheck={false}
          className="max-h-96 min-h-[220px] overflow-y-auto resize-y border-zinc-300 font-mono text-xs leading-relaxed"
          aria-label="HTML to render into a PDF"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            Shared demo key, limited to 5 renders/minute. No signup needed.
          </p>
          <Button onClick={renderPdf} disabled={loading} className="min-w-[140px]">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Rendering...
              </>
            ) : (
              "Render PDF"
            )}
          </Button>
        </div>
        {result ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="text-sm text-emerald-900">
              Done — {(result.bytes / 1024).toFixed(1)} KB of PDF produced.
            </p>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline">
                <a href={result.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" /> Open in tab
                </a>
              </Button>
              <Button asChild size="sm">
                <a href={result.url} download="pageforge-demo.pdf">
                  <Download className="h-4 w-4" /> Download
                </a>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
