import type { z } from "zod";

/**
 * Provider-agnostic AI interface.
 *
 * CLAUDE.md asks for provider-agnostic interfaces where practical. Everything
 * above this line — agents, workflows, scoring — depends only on this contract,
 * so swapping or adding a provider does not reach into agent code.
 *
 * The only operation exposed is a schema-constrained completion. There is
 * deliberately no free-text method: CLAUDE.md requires schema-constrained
 * structured outputs and rejection of malformed output, and a `complete(): string`
 * escape hatch would let a caller bypass both.
 */

export type AiEffort = "low" | "medium" | "high" | "xhigh" | "max";

export type StructuredRequest<T> = {
  /**
   * Stable for a given agent and prompt version. Kept separate from `user` so
   * the provider can mark it as a cache breakpoint — a system prompt that
   * varies per call would silently disable prompt caching.
   */
  system: string;
  /** The per-call payload. Varies every request; never cached. */
  user: string;
  schema: z.ZodType<T>;
  maxTokens: number;
  effort: AiEffort;
  signal?: AbortSignal;
};

export type AiUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  /** Local estimate in USD from a static price table — not a provider figure. */
  estimatedCostUsd: number;
};

export type StructuredResponse<T> = {
  output: T;
  model: string;
  usage: AiUsage;
  latencyMs: number;
};

export interface AiProvider {
  readonly name: string;
  /**
   * Returns output already validated against `schema`. Implementations must
   * throw an AiError rather than returning unvalidated data — a caller should
   * never have to re-check the shape.
   */
  completeStructured<T>(
    request: StructuredRequest<T>,
  ): Promise<StructuredResponse<T>>;
}
