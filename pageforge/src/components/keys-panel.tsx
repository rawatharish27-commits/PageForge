"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Copy, Check, Loader2, Plus, ShieldAlert, Trash2, KeyRound } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { OriginCodeBlock } from "@/components/origin-code-block"

export interface KeyRow {
  id: string
  name: string
  prefix: string
  lastUsedAt: string | null
  revokedAt: string | null
  createdAt: string
}

export function KeysPanel({ keys }: { keys: KeyRow[] }) {
  const router = useRouter()
  const [newKey, setNewKey] = useState<{ raw: string; name: string } | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [keyName, setKeyName] = useState("")
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<KeyRow | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [copied, setCopied] = useState(false)

  async function createKey() {
    setCreating(true)
    setCreateError(null)
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        setCreateError(data?.error?.message || "Could not create the key.")
        return
      }
      setNewKey({ raw: data.apiKey, name: data.key.name })
      setCreateOpen(false)
      setKeyName("")
      toast.success("API key created — copy it now, it will not be shown again.")
      router.refresh()
    } catch {
      setCreateError("Network error. Try again.")
    } finally {
      setCreating(false)
    }
  }

  async function revokeKey() {
    if (!revokeTarget) return
    setRevoking(true)
    try {
      const res = await fetch(`/api/keys/${revokeTarget.id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json()
        toast.error(data?.error?.message || "Could not revoke the key.")
        return
      }
      toast.success(`Key "${revokeTarget.name}" revoked.`)
      setRevokeTarget(null)
      router.refresh()
    } catch {
      toast.error("Network error. Try again.")
    } finally {
      setRevoking(false)
    }
  }

  async function copyRawKey() {
    if (!newKey) return
    try {
      await navigator.clipboard.writeText(newKey.raw)
      setCopied(true)
      toast.success("API key copied to clipboard")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Could not copy — select it manually.")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">API keys</h2>
          <p className="text-sm text-zinc-500">Keys are hashed at rest and shown in full only once.</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" /> Create key
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create a new API key</DialogTitle>
              <DialogDescription>
                Give the key a recognizable name (e.g. &ldquo;Invoice service&rdquo;). You will see
                the full key exactly once.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="key-name">Key name</Label>
              <Input
                id="key-name"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="Invoice service"
                maxLength={64}
              />
              {createError ? (
                <p className="text-sm text-red-600" role="alert">{createError}</p>
              ) : null}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={createKey} disabled={creating || keyName.trim().length === 0}>
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Create key
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {keys.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-8 text-center">
          <KeyRound className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium text-zinc-700">No API keys yet</p>
          <p className="mt-1 text-sm text-zinc-500">
            Create your first key to start rendering PDFs and screenshots.
          </p>
        </div>
      ) : (
        <div className="max-h-96 overflow-y-auto rounded-xl border border-zinc-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-zinc-50 text-left">
              <tr>
                <th className="px-4 py-2.5 font-medium text-zinc-500">Name</th>
                <th className="px-4 py-2.5 font-medium text-zinc-500">Key</th>
                <th className="hidden px-4 py-2.5 font-medium text-zinc-500 sm:table-cell">Last used</th>
                <th className="hidden px-4 py-2.5 font-medium text-zinc-500 md:table-cell">Created</th>
                <th className="px-4 py-2.5 font-medium text-zinc-500">Status</th>
                <th className="px-4 py-2.5" aria-label="Actions" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {keys.map((k) => (
                <tr key={k.id}>
                  <td className="max-w-[160px] truncate px-4 py-2.5 font-medium text-zinc-900" title={k.name}>
                    {k.name}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{k.prefix}&hellip;</td>
                  <td className="hidden px-4 py-2.5 text-zinc-500 sm:table-cell">
                    {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : "Never"}
                  </td>
                  <td className="hidden px-4 py-2.5 text-zinc-500 md:table-cell">
                    {new Date(k.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2.5">
                    {k.revokedAt ? (
                      <Badge variant="secondary" className="text-red-600">Revoked</Badge>
                    ) : (
                      <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Active</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {!k.revokedAt ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setRevokeTarget(k)}
                        aria-label={`Revoke key ${k.name}`}
                      >
                        <Trash2 className="h-4 w-4" /> Revoke
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Show-once dialog for a freshly created key */}
      {newKey ? (
        <Dialog open onOpenChange={(open) => !open && setNewKey(null)}>
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-500" />
                Copy your key now — it will not be shown again
              </DialogTitle>
              <DialogDescription>
                This is the only time the full key is visible. PageForge stores only a SHA-256 hash
                of it.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <code className="min-w-0 flex-1 break-all font-mono text-sm text-zinc-900">
                    {newKey.raw}
                  </code>
                  <Button size="sm" onClick={copyRawKey}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-zinc-900">
                  Quickstart — render your first PDF with this key:
                </p>
                <OriginCodeBlock
                  language="bash"
                  ariaLabel="Quickstart curl snippet with your new API key"
                  codeTemplate={`curl -X POST {{ORIGIN}}/api/v1/pdf \\
  -H "Authorization: Bearer ${newKey.raw}" \\
  -H "Content-Type: application/json" \\
  -d '{"html": "<h1>It works!</h1><p>My first PageForge render.</p>"}' \\
  --output first.pdf`}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setNewKey(null)}>
                I&apos;ve stored the key safely
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      <AlertDialog open={!!revokeTarget} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke &ldquo;{revokeTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Requests using this key will immediately start receiving 401 responses. This cannot
              be undone — create a new key to restore access.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                revokeKey()
              }}
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={revoking}
            >
              {revoking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Revoke key
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
