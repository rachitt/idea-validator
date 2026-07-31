"use client";

import {
  AlertTriangle,
  Check,
  CircleDashed,
  Loader2,
  MinusCircle,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import type { StageStatus, WorkflowStage } from "@/workflows/stages";

export type RunSnapshot = {
  id: string;
  status: string;
  stages: WorkflowStage[];
  errorCode: string | null;
  errorMessage: string | null;
};

const TERMINAL = new Set(["completed", "failed", "cancelled", "partial"]);

const STATUS_LABEL: Record<StageStatus, string> = {
  waiting: "Waiting",
  running: "In progress",
  completed: "Complete",
  failed: "Failed",
  skipped: "Skipped",
};

/**
 * design.md, "Analysis progress": a structured list of real stages, not a fake
 * chat transcript and not an indefinite spinner. Progress is persisted
 * server-side, so leaving the page and coming back resumes the same view.
 */
export function WorkflowProgress({
  projectId,
  initialRun,
}: {
  projectId: string;
  initialRun: RunSnapshot | null;
}) {
  const [run, setRun] = useState(initialRun);
  const [isRetrying, setIsRetrying] = useState(false);
  const isActive = run !== null && !TERMINAL.has(run.status);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    // spec.md section 14: workflow progress updates at least every 5 seconds.
    const interval = setInterval(async () => {
      const response = await fetch(
        `/api/projects/${projectId}/research-runs`,
        { cache: "no-store" },
      );

      if (response.ok) {
        const body = await response.json();
        setRun(body.run);

        if (body.run && TERMINAL.has(body.run.status)) {
          // Pull the freshly written assumptions into the page.
          window.location.reload();
        }
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [isActive, projectId]);

  if (!run || run.status === "completed") {
    return null;
  }

  const failed = run.status === "failed" || run.status === "partial";
  const completedCount = run.stages.filter(
    (stage) => stage.status === "completed",
  ).length;

  return (
    <section
      aria-labelledby="analysis-progress"
      className={cn(
        "rounded-card border bg-surface",
        failed ? "border-contradict-border" : "border-border-subtle",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-3">
        <h2 id="analysis-progress" className="font-medium text-ink">
          {failed ? "Analysis stopped early" : "Analyzing your idea"}
        </h2>
        <p
          className="font-mono text-[0.8125rem] text-ink-muted tabular"
          aria-live="polite"
        >
          {completedCount} of {run.stages.length} stages complete
        </p>
      </div>

      <ol className="divide-y divide-border-subtle">
        {run.stages.map((stage) => (
          <li
            key={stage.key}
            className="flex items-start gap-3 px-5 py-3"
            aria-current={stage.status === "running" ? "step" : undefined}
          >
            <StageIcon status={stage.status} />
            <div className="min-w-0 flex-1">
              <p className="text-[0.9375rem] text-ink">{stage.label}</p>
              {stage.detail ? (
                <p className="text-[0.875rem] text-ink-muted">{stage.detail}</p>
              ) : null}
            </div>
            <span
              className={cn(
                "shrink-0 font-mono text-[0.8125rem]",
                stage.status === "failed" ? "text-contradict" : "text-ink-faint",
              )}
            >
              {STATUS_LABEL[stage.status]}
            </span>
          </li>
        ))}
      </ol>

      {failed ? (
        <div className="border-t border-border-subtle bg-surface-sunken px-5 py-3">
          {/* design.md error states: what failed, what was preserved, what to do. */}
          <p className="text-[0.875rem] text-ink">
            {run.errorMessage ?? "The analysis could not be completed."}{" "}
            {completedCount > 0
              ? `The ${completedCount} completed ${completedCount === 1 ? "stage was" : "stages were"} saved — retrying picks up from where it stopped.`
              : "Your project and everything in it are unchanged."}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            disabled={isRetrying}
            onClick={async () => {
              setIsRetrying(true);
              const response = await fetch(
                `/api/research-runs/${run.id}/retry`,
                { method: "POST" },
              );

              if (response.ok) {
                const body = await response.json();
                setRun(body.run);
              }

              setIsRetrying(false);
            }}
          >
            {isRetrying ? "Retrying…" : "Retry from where it stopped"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function StageIcon({ status }: { status: StageStatus }) {
  const className = "mt-0.5 size-4 shrink-0";

  switch (status) {
    case "completed":
      return <Check aria-hidden="true" className={cn(className, "text-support")} />;
    case "running":
      return (
        <Loader2
          aria-hidden="true"
          className={cn(className, "animate-spin text-action")}
        />
      );
    case "failed":
      return (
        <AlertTriangle
          aria-hidden="true"
          className={cn(className, "text-contradict")}
        />
      );
    case "skipped":
      return (
        <MinusCircle aria-hidden="true" className={cn(className, "text-ink-faint")} />
      );
    default:
      return (
        <CircleDashed aria-hidden="true" className={cn(className, "text-ink-faint")} />
      );
  }
}
