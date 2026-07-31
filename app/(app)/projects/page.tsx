import type { Metadata } from "next";
import { Plus } from "lucide-react";
import Link from "next/link";

import { ProjectStatusBadge } from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/session";
import { listProjects } from "@/lib/projects/service";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const projects = await listProjects(user.id, { includeArchived: false });

  return (
    <>
      <PageHeader
        title="Projects"
        description="Every idea you are validating, most recently updated first."
        actions={
          <Button asChild>
            <Link href="/projects/new">
              <Plus aria-hidden="true" className="size-4" />
              New project
            </Link>
          </Button>
        }
      />

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          action={
            <Button asChild>
              <Link href="/projects/new">Create a project</Link>
            </Button>
          }
        >
          Create a project to turn an idea into assumptions, evidence, and a
          validation plan.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border-subtle bg-surface">
          <table className="w-full min-w-[52rem] border-collapse text-left">
            <caption className="sr-only">
              Projects in your workspaces, with status and current scores.
            </caption>
            <thead>
              <tr className="border-b border-border-subtle text-[0.8125rem] text-ink-faint">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Project
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Opportunity
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Evidence confidence
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Assumptions
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Evidence
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr
                  key={project.id}
                  className="border-b border-border-subtle last:border-b-0 hover:bg-surface-sunken"
                >
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-medium text-ink hover:underline underline-offset-4"
                    >
                      {project.name}
                    </Link>
                    {project.targetCustomer ? (
                      <span className="block text-[0.875rem] text-ink-muted">
                        {project.targetCustomer}
                      </span>
                    ) : null}
                  </th>
                  <td className="px-4 py-3">
                    <ProjectStatusBadge status={project.status} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink tabular">
                    {project.opportunityScore ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink tabular">
                    {project.evidenceConfidence === null
                      ? "—"
                      : `${project.evidenceConfidence}%`}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink-muted tabular">
                    {project._count.assumptions}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink-muted tabular">
                    {project._count.evidence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
