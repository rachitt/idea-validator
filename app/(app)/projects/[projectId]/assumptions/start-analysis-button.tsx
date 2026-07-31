"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * Starts an analysis run.
 *
 * Disabled until the idea summary is confirmed — spec.md 6.1 requires that
 * nothing is analyzed before confirmation, and a button that silently fails the
 * gate is worse than one that explains why it is unavailable.
 */
export function StartAnalysisButton({
  projectId,
  isConfirmed,
  hasAssumptions,
  isRunning,
}: {
  projectId: string;
  isConfirmed: boolean;
  hasAssumptions: boolean;
  isRunning: boolean;
}) {
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isConfirmed) {
    return (
      <p className="max-w-xs text-right text-[0.875rem] text-ink-muted">
        Confirm the idea summary on the overview page to start analysis.
      </p>
    );
  }

  return (
    <div className="text-right">
      <Button
        disabled={isStarting || isRunning}
        onClick={async () => {
          setError(null);
          setIsStarting(true);

          const response = await fetch(
            `/api/projects/${projectId}/research-runs`,
            { method: "POST" },
          );

          setIsStarting(false);

          if (!response.ok) {
            const body = await response.json().catch(() => null);
            setError(body?.message ?? "The analysis could not be started.");
            return;
          }

          router.refresh();
        }}
      >
        <Sparkles aria-hidden="true" className="size-4" />
        {isRunning
          ? "Analysis running…"
          : hasAssumptions
            ? "Re-run analysis"
            : "Extract assumptions"}
      </Button>

      {error ? (
        <p role="alert" className="mt-2 text-[0.875rem] text-contradict">
          {error}
        </p>
      ) : null}
    </div>
  );
}
