import Link from "next/link";
import { FileText, Zap } from "lucide-react";

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 font-semibold tracking-tight"
      aria-label="PageForge API home"
    >
      <span
        className={`relative flex h-8 w-8 items-center justify-center rounded-lg ${
          dark ? "bg-white/10" : "bg-zinc-900"
        }`}
      >
        <FileText className={`h-4.5 w-4.5 ${dark ? "text-white" : "text-white"}`} />
        <Zap
          className="absolute -right-1 -bottom-1 h-3 w-3 fill-emerald-500 text-emerald-500"
          aria-hidden
        />
      </span>
      <span className={dark ? "text-white" : "text-zinc-900"}>
        PageForge<span className="text-emerald-500"> API</span>
      </span>
    </Link>
  );
}
