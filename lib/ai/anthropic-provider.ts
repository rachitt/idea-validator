import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

import { AiError } from "./errors";
import type { AiProvider, StructuredRequest, StructuredResponse } from "./types";

/**
 * Anthropic implementation of the AiProvider contract.
 *
 * Notable choices, all of which follow from CLAUDE.md's "AI outputs" rules:
 *
 * - Structured outputs via `output_config.format` rather than parsing JSON out
 *   of prose. Output that does not satisfy the schema is rejected, not repaired.
 * - Adaptive thinking, with depth controlled per agent through `effort`.
 * - `cache_control` on the system block. Agent system prompts are stable per
 *   prompt version, so repeated runs read the prefix from cache instead of
 *   paying for it again.
 * - Server-side fallbacks. Claude Opus 5 safety classifiers can decline a
 *   request; `fallbacks: "default"` re-runs it on Anthropic's recommended
 *   fallback rather than surfacing a refusal for benign business analysis.
 */

const MODEL = "claude-opus-5";

/** Local estimate only, in USD per million tokens. */
const PRICE_PER_MTOK = {
  input: 5,
  output: 25,
  cacheRead: 0.5,
  cacheWrite: 6.25,
} as const;

export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  private readonly client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey, maxRetries: 0 });
  }

  async completeStructured<T>(
    request: StructuredRequest<T>,
  ): Promise<StructuredResponse<T>> {
    const startedAt = Date.now();

    let message;

    try {
      message = await this.client.beta.messages.parse(
        {
          model: MODEL,
          max_tokens: request.maxTokens,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          thinking: { type: "adaptive" },
          output_config: {
            effort: request.effort,
            format: betaZodOutputFormat(request.schema),
          },
          system: [
            {
              type: "text",
              text: request.system,
              cache_control: { type: "ephemeral" },
            },
          ],
          messages: [{ role: "user", content: request.user }],
        },
        { signal: request.signal },
      );
    } catch (error) {
      throw translateProviderError(error);
    }

    // Check why generation stopped before touching content — a refused or
    // truncated response still returns HTTP 200.
    if (message.stop_reason === "refusal") {
      throw new AiError(
        "refused",
        `category=${message.stop_details?.category ?? "unknown"}`,
      );
    }

    if (message.stop_reason === "max_tokens") {
      throw new AiError("truncated", `max_tokens=${request.maxTokens}`);
    }

    if (message.parsed_output === null) {
      throw new AiError(
        "invalid_output",
        `stop_reason=${message.stop_reason ?? "unknown"}`,
      );
    }

    const usage = message.usage;
    const inputTokens = usage.input_tokens ?? 0;
    const outputTokens = usage.output_tokens ?? 0;
    const cacheReadTokens = usage.cache_read_input_tokens ?? 0;
    const cacheCreationTokens = usage.cache_creation_input_tokens ?? 0;

    return {
      output: message.parsed_output,
      model: message.model,
      latencyMs: Date.now() - startedAt,
      usage: {
        inputTokens,
        outputTokens,
        cacheReadTokens,
        cacheCreationTokens,
        estimatedCostUsd:
          (inputTokens * PRICE_PER_MTOK.input +
            outputTokens * PRICE_PER_MTOK.output +
            cacheReadTokens * PRICE_PER_MTOK.cacheRead +
            cacheCreationTokens * PRICE_PER_MTOK.cacheWrite) /
          1_000_000,
      },
    };
  }
}

/**
 * Maps SDK exceptions onto our own codes. Uses the SDK's typed error classes
 * rather than matching on message text.
 */
function translateProviderError(error: unknown): AiError {
  if (error instanceof Anthropic.APIUserAbortError) {
    return new AiError("timeout", "request aborted");
  }

  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AiError("timeout", error.message);
  }

  if (error instanceof Anthropic.RateLimitError) {
    return new AiError("rate_limited", error.message);
  }

  if (error instanceof Anthropic.AuthenticationError) {
    return new AiError("not_configured", error.message);
  }

  if (error instanceof Anthropic.BadRequestError) {
    return new AiError("invalid_request", error.message);
  }

  if (error instanceof Anthropic.APIConnectionError) {
    return new AiError("provider_error", error.message);
  }

  if (error instanceof Anthropic.APIError) {
    // 529 overloaded and 5xx are worth retrying; other statuses are not.
    const status = error.status ?? 0;

    if (status === 529) {
      return new AiError("overloaded", error.message);
    }

    return new AiError(
      status >= 500 ? "provider_error" : "invalid_request",
      error.message,
    );
  }

  return new AiError(
    "provider_error",
    error instanceof Error ? error.message : String(error),
  );
}
