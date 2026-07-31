/**
 * Provider-neutral AI failures.
 *
 * CLAUDE.md forbids exposing raw provider errors to users, so every provider
 * failure is translated into one of these codes at the boundary. The `retryable`
 * flag is what the job worker keys its backoff on — nothing else needs to know
 * which provider produced the error.
 */

export type AiErrorCode =
  | "not_configured"
  | "invalid_request"
  | "rate_limited"
  | "overloaded"
  | "timeout"
  | "provider_error"
  | "refused"
  | "invalid_output"
  | "truncated";

const RETRYABLE: ReadonlySet<AiErrorCode> = new Set([
  "rate_limited",
  "overloaded",
  "timeout",
  "provider_error",
]);

/** User-facing text. Never includes provider payloads or stack detail. */
const MESSAGES: Record<AiErrorCode, string> = {
  not_configured:
    "The AI provider is not configured. Add ANTHROPIC_API_KEY to your environment.",
  invalid_request: "The request to the AI provider was rejected as invalid.",
  rate_limited: "The AI provider is rate limiting requests. This will retry.",
  overloaded: "The AI provider is temporarily overloaded. This will retry.",
  timeout: "The AI provider did not respond in time. This will retry.",
  provider_error: "The AI provider returned an error. This will retry.",
  refused: "The model declined to answer this request.",
  invalid_output:
    "The model returned output that did not match the expected shape. It was rejected rather than stored.",
  truncated:
    "The model's response was cut off before it was complete. It was rejected rather than stored.",
};

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly retryable: boolean;
  /** Provider-side detail. Logged server-side, never returned to a user. */
  readonly detail?: string;

  constructor(code: AiErrorCode, detail?: string) {
    super(MESSAGES[code]);
    this.name = "AiError";
    this.code = code;
    this.retryable = RETRYABLE.has(code);
    this.detail = detail;
  }

  /** Safe to show a user. */
  get userMessage(): string {
    return MESSAGES[this.code];
  }
}

export function isAiError(error: unknown): error is AiError {
  return error instanceof AiError;
}
