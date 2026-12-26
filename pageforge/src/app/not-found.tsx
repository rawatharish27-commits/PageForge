import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100">
          <FileQuestion className="h-6 w-6 text-zinc-600" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-zinc-900">Page not found</h1>
        <p className="mt-2 text-zinc-500">
          The URL you requested does not exist. The docs and the render API live on their usual
          paths.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild>
            <Link href="/">Back home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/documentation">Read the docs</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
