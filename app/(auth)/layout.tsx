import { redirect } from "next/navigation";

import { getSessionUserId } from "@/lib/auth/session";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (await getSessionUserId()) {
    redirect("/dashboard");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <p className="font-mono text-[0.8125rem] tracking-wide text-ink-faint uppercase">
            AI Startup Validator
          </p>
          <h1 className="mt-2 font-serif text-2xl leading-snug text-ink">
            Evidence before enthusiasm.
          </h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">
            Turn an idea into testable assumptions, cited evidence, and
            experiments with real thresholds.
          </p>
        </div>
        {children}
      </div>
    </main>
  );
}
