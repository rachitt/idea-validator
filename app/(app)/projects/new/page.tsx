import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/shell/page-header";
import { listWorkspacesForUser } from "@/lib/auth/access";
import { roleHasCapability } from "@/lib/auth/capabilities";
import { requireUser } from "@/lib/auth/session";

import { IntakeForm } from "./intake-form";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  const user = await requireUser();
  const workspaces = await listWorkspacesForUser(user.id);
  const writable = workspaces.filter((workspace) =>
    roleHasCapability(workspace.role, "project.create"),
  );

  if (writable.length === 0) {
    redirect("/projects");
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="What are you considering building?"
        description="Four short steps. Nothing is analyzed until you confirm the summary, and you can save a draft at any point."
      />
      <IntakeForm
        workspaces={writable.map(({ id, name }) => ({ id, name }))}
      />
    </div>
  );
}
