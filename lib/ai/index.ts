import { AnthropicProvider } from "./anthropic-provider";
import { AiError } from "./errors";
import type { AiProvider } from "./types";

let cached: AiProvider | undefined;
let override: AiProvider | undefined;

/**
 * Resolves the configured provider.
 *
 * Throws `not_configured` rather than returning a stub when no key is present:
 * a silent no-op provider would let a workflow "succeed" with empty output,
 * which is exactly the failure mode spec.md section 15 is written to prevent.
 */
export function getAiProvider(): AiProvider {
  if (override) {
    return override;
  }

  if (!cached) {
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      throw new AiError("not_configured");
    }

    cached = new AnthropicProvider(apiKey);
  }

  return cached;
}

export function isAiConfigured(): boolean {
  return Boolean(override ?? process.env.ANTHROPIC_API_KEY);
}

/**
 * Substitutes a provider for tests. Everything below the provider boundary —
 * agent contracts, schema validation, retries, scoring — stays real; only the
 * network call is replaced.
 */
export function setAiProviderForTesting(provider: AiProvider | undefined): void {
  override = provider;
  cached = undefined;
}

export { AiError, isAiError } from "./errors";
export type {
  AiEffort,
  AiProvider,
  AiUsage,
  StructuredRequest,
  StructuredResponse,
} from "./types";
