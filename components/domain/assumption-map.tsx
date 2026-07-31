"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpDown, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { AssumptionStatusBadge } from "@/components/domain/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Field,
  FieldLabel,
  FieldTextarea,
} from "@/components/ui/field";
import {
  ASSUMPTION_CATEGORY_LABEL,
  ASSUMPTION_STATUS_LABEL,
} from "@/lib/domain/labels";
import type {
  AssumptionCategory,
  AssumptionSource,
  AssumptionStatus,
} from "@/lib/generated/prisma/enums";
import type { RiskFactor } from "@/lib/scoring/risk";
import { cn } from "@/lib/utils/cn";

export type AssumptionRow = {
  id: string;
  statement: string;
  category: AssumptionCategory;
  source: AssumptionSource;
  status: AssumptionStatus;
  riskScore: number;
  rationale: string | null;
  evidenceCount: number;
  experimentCount: number;
  updatedAt: string;
  factors: RiskFactor[];
};

type SortKey = "risk" | "category" | "updated";

/**
 * The assumption map (design.md, "Assumption Map").
 *
 * A table, not a network graph — design.md explicitly rules the graph out for
 * the MVP. The default order is highest-risk first, because the whole point of
 * the screen is to answer "what should I test next".
 */
export function AssumptionMap({ assumptions }: { assumptions: AssumptionRow[] }) {
  const router = useRouter();
  const [categoryFilter, setCategoryFilter] = useState<AssumptionCategory | "all">("all");
  const [statusFilter, setStatusFilter] = useState<AssumptionStatus | "all">("all");
  const [hideSettled, setHideSettled] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("risk");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const filtered = assumptions.filter((assumption) => {
      if (categoryFilter !== "all" && assumption.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "all" && assumption.status !== statusFilter) {
        return false;
      }
      if (
        hideSettled &&
        (assumption.status === "supported" || assumption.status === "invalidated")
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "category":
          return a.category.localeCompare(b.category) || b.riskScore - a.riskScore;
        case "updated":
          return b.updatedAt.localeCompare(a.updatedAt);
        default:
          return b.riskScore - a.riskScore;
      }
    });
  }, [assumptions, categoryFilter, statusFilter, hideSettled, sortKey]);

  const selected = assumptions.find((a) => a.id === selectedId) ?? null;
  const categories = [...new Set(assumptions.map((a) => a.category))].sort();

  if (assumptions.length === 0) {
    return (
      <EmptyState title="No assumptions yet">
        Assumptions are extracted from your confirmed idea summary. Each one is
        written as a statement you could prove false, then ranked by importance
        and uncertainty.
      </EmptyState>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
          Category
          <select
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(event.target.value as AssumptionCategory | "all")
            }
            className="rounded-control border border-border-strong bg-surface px-2 py-1 text-[0.875rem] text-ink"
          >
            <option value="all">All</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {ASSUMPTION_CATEGORY_LABEL[category]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
          Status
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as AssumptionStatus | "all")
            }
            className="rounded-control border border-border-strong bg-surface px-2 py-1 text-[0.875rem] text-ink"
          >
            <option value="all">All</option>
            {(
              Object.keys(ASSUMPTION_STATUS_LABEL) as AssumptionStatus[]
            ).map((status) => (
              <option key={status} value={status}>
                {ASSUMPTION_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
          <input
            type="checkbox"
            checked={hideSettled}
            onChange={(event) => setHideSettled(event.target.checked)}
            className="size-4 rounded border-border-strong"
          />
          Hide settled
        </label>

        <p className="ml-auto font-mono text-[0.8125rem] text-ink-faint tabular">
          {visible.length} of {assumptions.length}
        </p>
      </div>

      <div className="overflow-x-auto rounded-card border border-border-subtle bg-surface">
        <table className="w-full min-w-[60rem] border-collapse text-left">
          <caption className="sr-only">
            Assumptions for this project. Sorted by {sortKey}. Select a row to
            see why it is ranked where it is.
          </caption>
          <thead>
            <tr className="border-b border-border-subtle text-[0.8125rem] text-ink-faint">
              <th scope="col" className="px-4 py-2.5 font-medium">
                Assumption
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                <SortButton
                  active={sortKey === "category"}
                  onClick={() => setSortKey("category")}
                >
                  Category
                </SortButton>
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                <SortButton
                  active={sortKey === "risk"}
                  onClick={() => setSortKey("risk")}
                >
                  Risk
                </SortButton>
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Evidence
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Tests
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                <SortButton
                  active={sortKey === "updated"}
                  onClick={() => setSortKey("updated")}
                >
                  Updated
                </SortButton>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((assumption) => (
              <tr
                key={assumption.id}
                className="border-b border-border-subtle last:border-b-0 hover:bg-surface-sunken"
              >
                <th scope="row" className="px-4 py-3 font-normal">
                  <button
                    type="button"
                    onClick={() => setSelectedId(assumption.id)}
                    className="text-left text-ink hover:underline underline-offset-4"
                  >
                    {assumption.statement}
                  </button>
                  {assumption.source === "founder" ? (
                    <Badge tone="neutral" className="ml-2 align-middle">
                      Yours
                    </Badge>
                  ) : null}
                </th>
                <td className="px-4 py-3 text-[0.875rem] text-ink-muted">
                  {ASSUMPTION_CATEGORY_LABEL[assumption.category]}
                </td>
                <td className="px-4 py-3 text-right">
                  <RiskCell score={assumption.riskScore} />
                </td>
                <td className="px-4 py-3">
                  <AssumptionStatusBadge status={assumption.status} />
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink-muted tabular">
                  {assumption.evidenceCount}
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink-muted tabular">
                  {assumption.experimentCount}
                </td>
                <td className="px-4 py-3 font-mono text-[0.8125rem] text-ink-faint">
                  {new Date(assumption.updatedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AssumptionDrawer
        assumption={selected}
        onClose={() => setSelectedId(null)}
        onSaved={() => {
          setSelectedId(null);
          router.refresh();
        }}
      />
    </>
  );
}

function SortButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1 hover:text-ink",
        active && "font-semibold text-ink",
      )}
    >
      {children}
      <ArrowUpDown aria-hidden="true" className="size-3" />
    </button>
  );
}

/** Risk shown as a number plus a band label — never colour alone. */
function RiskCell({ score }: { score: number }) {
  const band = score >= 70 ? "high" : score >= 40 ? "medium" : "low";
  const tone =
    band === "high"
      ? "text-contradict"
      : band === "medium"
        ? "text-caution"
        : "text-ink-muted";

  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className={cn("font-mono tabular", tone)}>{score}</span>
      <span className="text-[0.75rem] text-ink-faint uppercase">{band}</span>
    </span>
  );
}

function AssumptionDrawer({
  assumption,
  onClose,
  onSaved,
}: {
  assumption: AssumptionRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  return (
    <Dialog.Root
      open={assumption !== null}
      onOpenChange={(open) => {
        if (!open) {
          setIsEditing(false);
          setError(null);
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25" />
        <Dialog.Content className="fixed top-0 right-0 z-50 flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-border-subtle bg-surface shadow-xl">
          {assumption ? (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-6 py-4">
                <div>
                  <Dialog.Title className="text-base font-semibold text-ink">
                    {ASSUMPTION_CATEGORY_LABEL[assumption.category]} assumption
                  </Dialog.Title>
                  <Dialog.Description className="text-[0.875rem] text-ink-muted">
                    {assumption.source === "founder"
                      ? "Written by you"
                      : "Generated from your idea summary"}
                  </Dialog.Description>
                </div>
                <Dialog.Close className="rounded-control p-1 text-ink-faint hover:bg-surface-sunken hover:text-ink">
                  <X aria-hidden="true" className="size-4" />
                  <span className="sr-only">Close</span>
                </Dialog.Close>
              </div>

              <div className="flex flex-col gap-6 px-6 py-5">
                {isEditing ? (
                  <form
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setError(null);
                      setIsSaving(true);

                      const response = await fetch(
                        `/api/assumptions/${assumption.id}`,
                        {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ statement: draft }),
                        },
                      );

                      setIsSaving(false);

                      if (!response.ok) {
                        const body = await response.json().catch(() => null);
                        setError(
                          body?.fieldErrors?.statement?.[0] ??
                            body?.message ??
                            "The assumption could not be saved.",
                        );
                        return;
                      }

                      setIsEditing(false);
                      onSaved();
                    }}
                    className="flex flex-col gap-3"
                  >
                    <Field
                      error={error ?? undefined}
                      hint="Rewrite it so a specific observation could show it false."
                    >
                      <FieldLabel>Assumption</FieldLabel>
                      <FieldTextarea
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        rows={4}
                      />
                    </Field>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={isSaving}>
                        {isSaving ? "Saving…" : "Save"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setIsEditing(false);
                          setError(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <p className="font-serif text-[1.125rem] leading-snug text-ink">
                      {assumption.statement}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 -ml-3"
                      onClick={() => {
                        setDraft(assumption.statement);
                        setIsEditing(true);
                      }}
                    >
                      <Pencil aria-hidden="true" className="size-3.5" />
                      Edit wording
                    </Button>
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-[0.875rem] font-semibold text-ink">
                    Why it ranks here
                  </h3>
                  <p className="mb-3 text-[0.9375rem] text-ink-muted">
                    {assumption.rationale ??
                      "No rationale was recorded for this assumption."}
                  </p>

                  {/* The factor breakdown is what makes the score explainable
                      rather than an opaque number (CLAUDE.md, scoring rules). */}
                  <dl className="flex flex-col gap-2">
                    {assumption.factors.map((factor) => (
                      <div key={factor.key} className="flex items-center gap-3">
                        <dt className="w-32 shrink-0 text-[0.875rem] text-ink-muted">
                          {factor.label}
                        </dt>
                        <dd className="flex flex-1 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken"
                          >
                            <span
                              className="block h-full rounded-full bg-action"
                              style={{ width: `${factor.value}%` }}
                            />
                          </span>
                          <span className="w-8 text-right font-mono text-[0.8125rem] text-ink tabular">
                            {factor.value}
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-border-subtle pt-4">
                  <div>
                    <p className="text-[0.8125rem] font-medium text-ink-faint">
                      Evidence
                    </p>
                    <p className="font-mono text-lg text-ink tabular">
                      {assumption.evidenceCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.8125rem] font-medium text-ink-faint">
                      Experiments
                    </p>
                    <p className="font-mono text-lg text-ink tabular">
                      {assumption.experimentCount}
                    </p>
                  </div>
                </div>

                {assumption.evidenceCount === 0 ? (
                  <p className="rounded-control border border-caution-border bg-caution-soft px-3 py-2 text-[0.875rem] text-caution">
                    This assumption has no evidence yet. Add a source or create
                    an experiment to test it.
                  </p>
                ) : null}
              </div>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
