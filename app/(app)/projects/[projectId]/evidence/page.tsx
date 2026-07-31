import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EvidenceStanceBadge } from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { requireProjectAccess } from "@/lib/auth/access";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import {
  EVIDENCE_STRENGTH_LABEL,
  EVIDENCE_TYPE_LABEL,
} from "@/lib/domain/labels";

export const metadata: Metadata = { title: "Evidence" };

export default async function ProjectEvidencePage({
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

  // Contradicting evidence is ordered alongside supporting evidence, never
  // below it (design.md, "Evidence Library").
  const evidence = await prisma.evidence.findMany({
    where: { projectId },
    orderBy: { collectedAt: "desc" },
    select: {
      id: true,
      claim: true,
      summary: true,
      stance: true,
      type: true,
      strength: true,
      sourceTitle: true,
      sourceUrl: true,
      collectedAt: true,
      verificationStatus: true,
      freshnessStatus: true,
      assumption: { select: { id: true, statement: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Evidence"
        description="Every source behind this project, with what it supports or contradicts."
      />

      {evidence.length === 0 ? (
        <EmptyState title="No evidence yet">
          This project has no evidence. Add a source by hand, or run research to
          collect cited support and contradiction for the riskiest assumptions.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {evidence.map((item) => (
            <li
              key={item.id}
              className="rounded-card border border-border-subtle bg-surface p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <EvidenceStanceBadge stance={item.stance} />
                <span className="font-mono text-[0.8125rem] text-ink-muted">
                  {EVIDENCE_TYPE_LABEL[item.type]} ·{" "}
                  {EVIDENCE_STRENGTH_LABEL[item.strength]} ·{" "}
                  {item.collectedAt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
                {item.freshnessStatus === "stale" ? (
                  <span className="font-mono text-[0.8125rem] text-caution">
                    stale
                  </span>
                ) : null}
              </div>

              <p className="mt-2 text-[0.9375rem] text-ink">{item.claim}</p>

              {item.summary ? (
                <p className="mt-1 text-[0.875rem] text-ink-muted">
                  {item.summary}
                </p>
              ) : null}

              {item.assumption ? (
                <p className="mt-2 text-[0.875rem] text-ink-muted">
                  <span className="text-ink-faint">Tests: </span>
                  {item.assumption.statement}
                </p>
              ) : null}

              {item.sourceUrl ? (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="mt-2 inline-block font-mono text-[0.8125rem] text-action underline underline-offset-4"
                >
                  {item.sourceTitle ?? item.sourceUrl}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
