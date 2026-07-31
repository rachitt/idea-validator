import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AssumptionStatusBadge } from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { requireProjectAccess } from "@/lib/auth/access";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { ASSUMPTION_CATEGORY_LABEL } from "@/lib/domain/labels";

export const metadata: Metadata = { title: "Assumptions" };

export default async function AssumptionsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  try {
    await requireProjectAccess(user.id, projectId, "project.view");
  } catch (error) {
    if (isAccessError(error)) {
      notFound();
    }
    throw error;
  }

  // design.md: "The highest-risk unverified assumptions should appear first."
  const assumptions = await prisma.assumption.findMany({
    where: { projectId },
    orderBy: [{ riskScore: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      statement: true,
      category: true,
      source: true,
      status: true,
      riskScore: true,
      confidence: true,
      updatedAt: true,
      _count: { select: { evidence: true, experiments: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Assumptions"
        description="Every claim this idea depends on, ranked by what it would cost you to be wrong."
      />

      {assumptions.length === 0 ? (
        <EmptyState title="No assumptions yet">
          Assumptions are extracted from your confirmed idea summary. Each one
          is written as a statement you could prove false, then ranked by
          importance and uncertainty.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border-subtle bg-surface">
          <table className="w-full min-w-[56rem] border-collapse text-left">
            <caption className="sr-only">
              Assumptions for this project, highest risk first.
            </caption>
            <thead>
              <tr className="border-b border-border-subtle text-[0.8125rem] text-ink-faint">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Assumption
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Category
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Risk
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Evidence
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Experiments
                </th>
              </tr>
            </thead>
            <tbody>
              {assumptions.map((assumption) => (
                <tr
                  key={assumption.id}
                  className="border-b border-border-subtle last:border-b-0"
                >
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="text-ink">{assumption.statement}</span>
                    {assumption.source === "founder" ? (
                      <Badge tone="neutral" className="ml-2 align-middle">
                        Yours
                      </Badge>
                    ) : null}
                  </th>
                  <td className="px-4 py-3 text-[0.875rem] text-ink-muted">
                    {ASSUMPTION_CATEGORY_LABEL[assumption.category]}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink tabular">
                    {assumption.riskScore}
                  </td>
                  <td className="px-4 py-3">
                    <AssumptionStatusBadge status={assumption.status} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink-muted tabular">
                    {assumption._count.evidence}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink-muted tabular">
                    {assumption._count.experiments}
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
