"use client"

import { useRef, useState, type FormEvent } from "react"
import { Download, ExternalLink, Loader2, FileText } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SAMPLE_HTML } from "@/lib/sample-html"

export function PlaygroundWidget({ hasKeys }: { hasKeys: boolean }) {
  const [html, setHtml] = useState(SAMPLE_HTML)
  const [pageSize, setPageSize] = useState<"A4" | "Letter">("A4")
  const [filename, setFilename] = useState("pageforge-playground")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ url: string; bytes: number; ms: number } | null>(null)
  const urlRef = useRef<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!html.trim()) {
      toast.error("Add some HTML to render.")
      return
    }
    setLoading(true)
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    setResult(null)
    const started = Date.now()
    try {
      const res = await fetch("/api/playground/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html, pageSize, filename: filename.trim() || "pageforge-playground" }),
      })
      if (!res.ok) {
        let message = `Render failed (${res.status})`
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
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      setResult({ url, bytes: blob.size, ms: Date.now() - started })
      toast.success("PDF ready — download it below.")
    } catch {
      toast.error("Network error while rendering. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="html">HTML document</Label>
          <span className="font-mono text-xs text-zinc-400">{html.length.toLocaleString()} chars</span>
        </div>
        <Textarea
          id="html"
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          spellCheck={false}
          className="max-h-[480px] min-h-[380px] overflow-y-auto resize-y border-zinc-300 font-mono text-xs leading-relaxed"
          aria-label="HTML source to render"
        />
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-sm font-medium text-zinc-900">Render options</p>
          <div className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pageSize">Page size</Label>
              <Select value={pageSize} onValueChange={(v) => setPageSize(v as "A4" | "Letter")}>
                <SelectTrigger id="pageSize" aria-label="Page size">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A4">A4</SelectItem>
                  <SelectItem value="Letter">Letter</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filename">File name</Label>
              <Input
                id="filename"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="pageforge-playground"
                maxLength={64}
              />
              <p className="text-xs text-zinc-400">.pdf is added automatically.</p>
            </div>
          </div>
          <Button type="submit" className="mt-4 w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Rendering...
              </>
            ) : (
              "Render PDF"
            )}
          </Button>
        </div>

        {!hasKeys ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            You have no active API key — create one in the dashboard first. Renders are metered
            against your account.
          </p>
        ) : (
          <p className="text-xs text-zinc-500">
            Renders use your first active API key server-side and count against your monthly quota
            (10 renders/minute).
          </p>
        )}

        {result ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-900">
              <FileText className="h-4 w-4" /> PDF ready
            </p>
            <p className="mt-1 text-xs text-emerald-800">
              {(result.bytes / 1024).toFixed(1)} KB &middot; {result.ms} ms
            </p>
            <div className="mt-3 space-y-2">
              <Button asChild size="sm" className="w-full">
                <a href={result.url} download={`${filename || "pageforge-playground"}.pdf`}>
                  <Download className="h-4 w-4" /> Download PDF
                </a>
              </Button>
              <Button asChild size="sm" variant="outline" className="w-full">
                <a href={result.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" /> Open in new tab
                </a>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </form>
  )
}
