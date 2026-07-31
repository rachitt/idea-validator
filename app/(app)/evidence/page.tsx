import type { Metadata } from "next";
import Link from "next/link";

import { EvidenceStanceBadge } from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import {
  EVIDENCE_STRENGTH_LABEL,
  EVIDENCE_TYPE_LABEL,
} from "@/lib/domain/labels";

export const metadata: Metadata = { title: "Evidence Library" };

export default async function EvidenceLibraryPage() {
  const user = await requireUser();

  const evidence = await prisma.evidence.findMany({
    where: { project: { workspace: { members: { some: { userId: user.id } } } } },
    orderBy: { collectedAt: "desc" },
    take: 100,
    select: {
      id: true,
      claim: true,
      stance: true,
      type: true,
      strength: true,
      sourceTitle: true,
      sourceUrl: true,
      collectedAt: true,
      project: { select: { id: true, name: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Evidence Library"
        description="Every source across your projects. Contradicting evidence is listed alongside supporting evidence, never below it."
      />

      {evidence.length === 0 ? (
        <EmptyState title="No evidence yet">
          Evidence accumulates as you run research and record what really
          happened in your experiments.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {evidence.map((item) => (
            <li
              key={item.id}
              className="rounded-card border border-border-subtle bg-surface px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <EvidenceStanceBadge stance={item.stance} />
                <span className="font-mono text-[0.8125rem] text-ink-muted">
                  {EVIDENCE_TYPE_LABEL[item.type]} ·{" "}
                  {EVIDENCE_STRENGTH_LABEL[item.strength]}
                </span>
                <Link
                  href={`/projects/${item.project.id}/evidence`}
                  className="ml-auto font-mono text-[0.8125rem] text-ink-faint hover:underline underline-offset-4"
                >
                  {item.project.name}
                </Link>
              </div>
              <p className="mt-2 text-[0.9375rem] text-ink">{item.claim}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
