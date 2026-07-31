import { cn } from "@/lib/utils/cn";

type ConfidenceBandProps = {
  /** Opportunity score, 0–100. Null when nothing has been scored yet. */
  score: number | null;
  /** Evidence confidence, 0–100. Null is treated as zero confidence. */
  confidence: number | null;
  className?: string;
};

/**
 * The product's central claim, drawn.
 *
 * CLAUDE.md requires opportunity and evidence confidence to stay separate, and
 * that "a promising idea with weak evidence must remain visibly uncertain". A
 * single number on a progress bar says the opposite — it looks precise.
 *
 * So the score is a marker inside a band whose width is the room the score
 * still has to move. Low confidence produces a band spanning most of the track:
 * the interface shows that it does not yet know. As verified evidence arrives
 * the band tightens around the marker.
 *
 * The band is decorative in the accessibility tree; the text summary beneath it
 * carries the same information (spec.md section 16, "text summaries for
 * charts").
 */
export function ConfidenceBand({
  score,
  confidence,
  className,
}: ConfidenceBandProps) {
  const hasScore = score !== null;
  const clampedScore = hasScore ? clamp(score, 0, 100) : 50;
  const clampedConfidence = clamp(confidence ?? 0, 0, 100);

  // Half-width of the band: ±45 points at zero confidence, narrowing to ±2 at
  // full confidence. The floor keeps the band visible — no amount of evidence
  // makes an estimate exact.
  const halfWidth = 2 + ((100 - clampedConfidence) / 100) * 43;
  const bandStart = clamp(clampedScore - halfWidth, 0, 100);
  const bandEnd = clamp(clampedScore + halfWidth, 0, 100);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        className="relative h-9 w-full overflow-hidden rounded-control border border-border-subtle bg-surface-sunken"
        aria-hidden="true"
      >
        {/* Quartile ticks give the band a scale to be read against. */}
        {[25, 50, 75].map((tick) => (
          <span
            key={tick}
            className="absolute top-0 bottom-0 w-px bg-border-subtle"
            style={{ left: `${tick}%` }}
          />
        ))}

        <span
          className="absolute top-0 bottom-0 border-x border-action-border bg-action-soft"
          style={{
            left: `${bandStart}%`,
            width: `${Math.max(bandEnd - bandStart, 0.5)}%`,
          }}
        />

        {hasScore ? (
          <span
            className="absolute top-1 bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-action"
            style={{ left: `${clampedScore}%` }}
          />
        ) : null}
      </div>

      <p className="text-[0.875rem] text-ink-muted">
        {hasScore ? (
          <>
            <span className="tabular font-mono text-ink">{clampedScore}</span>
            <span> opportunity, </span>
            <span className="tabular font-mono text-ink">
              {clampedConfidence}%
            </span>
            <span> evidence confidence. </span>
            {describeBand(clampedConfidence, bandStart, bandEnd)}
          </>
        ) : (
          "Not scored yet. The score appears once assumptions have been ranked and evidence collected."
        )}
      </p>
    </div>
  );
}

function describeBand(
  confidence: number,
  bandStart: number,
  bandEnd: number,
): string {
  const range = `${Math.round(bandStart)}–${Math.round(bandEnd)}`;

  if (confidence < 25) {
    return `On the evidence so far this could sit anywhere from ${range}.`;
  }

  if (confidence < 60) {
    return `The likely range is ${range} and will narrow as evidence is verified.`;
  }

  return `The likely range is ${range}.`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
