type SummaryFields = {
  targetCustomer: string | null;
  problem: string | null;
  proposedSolution: string | null;
  currentAlternative: string | null;
};

/**
 * Composes a first-draft idea summary from what the founder already wrote.
 *
 * This is deliberately deterministic string assembly, not generation. spec.md
 * 6.2 forbids introducing unsupported business claims during normalization, and
 * the user edits and confirms this text before anything is analyzed. The
 * Intake Agent replaces this draft in Milestone 2; the confirm gate around it
 * does not change.
 */
export function composeIdeaSummaryDraft(fields: SummaryFields): string {
  const parts: string[] = [];

  if (fields.proposedSolution && fields.targetCustomer) {
    parts.push(
      `${sentence(fields.proposedSolution)} for ${lower(fields.targetCustomer)}.`,
    );
  } else if (fields.proposedSolution) {
    parts.push(`${sentence(fields.proposedSolution)}.`);
  }

  if (fields.problem) {
    parts.push(`It addresses this problem: ${lower(fields.problem)}.`);
  }

  if (fields.currentAlternative) {
    parts.push(`Today they use ${lower(fields.currentAlternative)}.`);
  }

  return parts.join(" ").replace(/\.\./g, ".");
}

function sentence(value: string): string {
  const trimmed = value.trim().replace(/[.\s]+$/, "");
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function lower(value: string): string {
  const trimmed = value.trim().replace(/[.\s]+$/, "");
  // Leave acronyms and proper nouns alone; only de-capitalise a plain sentence.
  return /^[A-Z][a-z]/.test(trimmed)
    ? trimmed.charAt(0).toLowerCase() + trimmed.slice(1)
    : trimmed;
}
