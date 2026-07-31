import Link from "next/link";

import { GlobalNav } from "@/components/shell/global-nav";
import { UserMenu } from "@/components/shell/user-menu";
import { listWorkspacesForUser } from "@/lib/auth/access";
import { requireUser } from "@/lib/auth/session";

/**
 * Every authenticated page renders through here, so the session check happens
 * once. Pages and API routes still authorize each resource individually —
 * this only establishes who is asking.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const workspaces = await listWorkspacesForUser(user.id);
  const activeWorkspace = workspaces[0];

  return (
    <div className="flex min-h-full flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface">
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-6 px-4 py-2.5 sm:px-6">
          <Link
            href="/dashboard"
            className="flex shrink-0 items-baseline gap-2 font-mono text-[0.8125rem] tracking-wide text-ink uppercase"
          >
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full bg-action"
            />
            Validator
          </Link>

          <div className="ml-auto flex items-center gap-3">
            <UserMenu
              name={user.name}
              email={user.email}
              workspaceName={activeWorkspace?.name ?? "No workspace"}
            />
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
          <GlobalNav />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
