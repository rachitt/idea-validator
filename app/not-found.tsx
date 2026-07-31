import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="max-w-md text-center">
        <p className="font-mono text-[0.8125rem] tracking-wide text-ink-faint uppercase">
          Not found
        </p>
        <h1 className="mt-2 font-serif text-2xl leading-snug text-ink">
          That page does not exist
        </h1>
        <p className="mt-2 text-[0.9375rem] text-ink-muted">
          It may have been deleted, or it belongs to a workspace you are not a
          member of. Nothing has been changed.
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
