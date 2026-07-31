/**
 * Domain-level access failures. Route handlers translate these into status
 * codes; nothing else should construct HTTP responses for access control.
 */

export type AccessFailure = "unauthenticated" | "not_found" | "forbidden";

export class AccessError extends Error {
  readonly failure: AccessFailure;

  constructor(failure: AccessFailure, message?: string) {
    super(message ?? failure);
    this.name = "AccessError";
    this.failure = failure;
  }
}

export function isAccessError(error: unknown): error is AccessError {
  return error instanceof AccessError;
}

export const ACCESS_STATUS: Record<AccessFailure, number> = {
  unauthenticated: 401,
  not_found: 404,
  forbidden: 403,
};
