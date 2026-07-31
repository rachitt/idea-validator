import type { AgentDefinition } from "@/agents/types";
import { prisma } from "@/lib/db/client";
import type { Prisma } from "@/lib/generated/prisma/client";

import { AiError, isAiError } from "./errors";
import { getAiProvider } from "./index";

/**
 * Runs one bounded agent and records the execution.
 *
 * spec.md section 4 requires an AgentRun row carrying the input, output, prompt
 * version, model, token usage, latency, and error code. That row is written
 * whether the agent succeeds or fails — a failed run that leaves no trace
 * cannot be retried or debugged, and spec.md section 15 requires failed agent
 * runs to be retryable.
 */

export type RunAgentOptions = {
  researchRunId: string;
  signal?: AbortSignal;
};

export type AgentRunResult<Output> = {
  output: Output;
  agentRunId: string;
  tokenUsage: number;
  estimatedCostUsd: number;
};

export async function runAgent<Input, Output>(
  definition: AgentDefinition<Input, Output>,
  input: Input,
  options: RunAgentOptions,
): Promise<AgentRunResult<Output>> {
  // The agent's own input schema is the boundary. A caller that assembled the
  // input wrongly should fail here, before a request is paid for.
  const parsedInput = definition.inputSchema.safeParse(input);

  if (!parsedInput.success) {
    throw new AiError(
      "invalid_request",
      `input failed ${definition.type} schema: ${parsedInput.error.message}`,
    );
  }

  const agentRun = await prisma.agentRun.create({
    data: {
      researchRunId: options.researchRunId,
      agentType: definition.type,
      status: "running",
      promptVersion: definition.promptVersion,
      inputJson: toJson(parsedInput.data),
      startedAt: new Date(),
    },
    select: { id: true },
  });

  const provider = getAiProvider();
  const system = definition.buildSystemPrompt();
  const user = definition.buildUserPrompt(parsedInput.data);

  let lastError: AiError = new AiError("provider_error", "no attempt was made");
  let totalTokens = 0;
  let totalCost = 0;

  for (let attempt = 1; attempt <= definition.maxAttempts; attempt += 1) {
    // Each attempt gets its own timeout, and the caller's cancellation signal
    // aborts the whole run rather than just the current attempt.
    const timeout = AbortSignal.timeout(definition.timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeout])
      : timeout;

    try {
      const response = await provider.completeStructured({
        system,
        user,
        schema: definition.outputSchema,
        maxTokens: definition.maxTokens,
        effort: definition.effort,
        signal,
      });

      totalTokens +=
        response.usage.inputTokens + response.usage.outputTokens;
      totalCost += response.usage.estimatedCostUsd;

      // Requirements the schema cannot express — e.g. "cover at least one
      // distribution assumption". Treated as a failed attempt so the model
      // gets another try rather than the caller receiving bad output.
      const complaint = definition.validate?.(response.output, parsedInput.data);

      if (complaint) {
        lastError = new AiError("invalid_output", complaint);

        if (attempt < definition.maxAttempts) {
          continue;
        }

        break;
      }

      await prisma.agentRun.update({
        where: { id: agentRun.id },
        data: {
          status: "completed",
          outputJson: toJson(response.output),
          model: response.model,
          tokenUsage: totalTokens,
          latencyMs: response.latencyMs,
          completedAt: new Date(),
        },
      });

      return {
        output: response.output,
        agentRunId: agentRun.id,
        tokenUsage: totalTokens,
        estimatedCostUsd: totalCost,
      };
    } catch (error) {
      lastError = isAiError(error)
        ? error
        : new AiError(
            "provider_error",
            error instanceof Error ? error.message : String(error),
          );

      // Only transient failures are worth another attempt. A refusal or a
      // malformed schema will not fix itself, and retrying wastes tokens.
      const worthRetrying =
        lastError.retryable || lastError.code === "invalid_output";

      if (!worthRetrying || attempt === definition.maxAttempts) {
        break;
      }

      await backoff(attempt, options.signal);
    }
  }

  await prisma.agentRun.update({
    where: { id: agentRun.id },
    data: {
      status: lastError.code === "timeout" ? "cancelled" : "failed",
      errorCode: lastError.code,
      tokenUsage: totalTokens,
      completedAt: new Date(),
    },
  });

  console.error(
    `Agent ${definition.type}@${definition.promptVersion} failed:`,
    lastError.code,
    lastError.detail,
  );

  throw lastError;
}

/** 1s, 2s, 4s … with jitter, so concurrent workers do not retry in lockstep. */
async function backoff(attempt: number, signal?: AbortSignal): Promise<void> {
  const base = Math.min(1000 * 2 ** (attempt - 1), 8000);
  const delay = base + Math.floor(Math.random() * 250);

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delay);

    function onAbort() {
      clearTimeout(timer);
      reject(new AiError("timeout", "cancelled during backoff"));
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Prisma's Json column type rejects `undefined`; round-trip to normalise. */
function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
