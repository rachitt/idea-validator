import type { z } from "zod";

import type { AiEffort } from "@/lib/ai";
import type { AgentType } from "@/lib/generated/prisma/enums";

/**
 * The agent contract from CLAUDE.md: "Each agent must have a narrow input
 * schema, a narrow output schema, a clearly defined objective, explicit
 * forbidden behaviors, bounded tool access, timeout and retry behavior, and
 * traceable execution metadata."
 *
 * Everything except the execution metadata is declared here; the runner in
 * lib/ai/run-agent.ts supplies the rest. Agents are data, not code paths — they
 * cannot reach the database, call other agents, or widen their own scope.
 *
 * Tool access is bounded by construction: the provider interface exposes no
 * tools at all. The research agents in Milestone 3 will need them, and will get
 * an explicit per-agent allowlist rather than ambient access.
 */
export type AgentDefinition<Input, Output> = {
  type: AgentType;
  /**
   * Bumped whenever the prompt changes in a way that alters output. Stored on
   * every AgentRun so a result can be traced back to the exact prompt that
   * produced it.
   */
  promptVersion: string;
  /** One sentence. Also rendered into the prompt. */
  objective: string;
  /** Rendered into the prompt verbatim, and the reason each rule exists. */
  forbidden: readonly string[];
  inputSchema: z.ZodType<Input>;
  outputSchema: z.ZodType<Output>;
  /** Must be stable for a given promptVersion so the prefix stays cacheable. */
  buildSystemPrompt: () => string;
  buildUserPrompt: (input: Input) => string;
  maxTokens: number;
  effort: AiEffort;
  timeoutMs: number;
  maxAttempts: number;
  /**
   * Checks the model's output against requirements the schema cannot express —
   * coverage rules, cross-field consistency. Returning a message rejects the
   * output and consumes an attempt, so the model gets another chance.
   */
  validate?: (output: Output, input: Input) => string | null;
};

/** Convenience alias for a definition whose types are not yet known. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAgentDefinition = AgentDefinition<any, any>;
