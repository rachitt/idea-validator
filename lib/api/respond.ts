import { NextResponse } from "next/server";
import type { ZodError, ZodType } from "zod";

import { EvidenceLossNotConfirmedError } from "@/lib/assumptions/service";
import { ACCESS_STATUS, isAccessError } from "@/lib/auth/errors";
import { isAiError } from "@/lib/ai";
import { ProjectNotReadyError } from "@/lib/projects/service";

export type ApiErrorBody = {
  error: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export function jsonError(
  status: number,
  error: string,
  message: string,
  fieldErrors?: Record<string, string[]>,
) {
  return NextResponse.json<ApiErrorBody>(
    { error, message, ...(fieldErrors ? { fieldErrors } : {}) },
    { status },
  );
}

export function validationError(error: ZodError) {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    (fieldErrors[key] ??= []).push(issue.message);
  }

  return jsonError(
    422,
    "validation_failed",
    "Some fields need attention.",
    fieldErrors,
  );
}

/**
 * Parses a request body against a schema, returning either the typed value or a
 * ready-made 400/422 response.
 */
export async function parseJsonBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: jsonError(400, "invalid_json", "Request body must be JSON."),
    };
  }

  const parsed = schema.safeParse(raw);

  if (!parsed.success) {
    return { ok: false, response: validationError(parsed.error) };
  }

  return { ok: true, data: parsed.data };
}

/**
 * Single place where domain errors become HTTP responses.
 *
 * Anything unrecognised is logged server-side and reported as a generic 500:
 * spec.md section 12 and CLAUDE.md both forbid surfacing raw provider or
 * database errors to users.
 */
export function handleRouteError(error: unknown): NextResponse {
  if (isAccessError(error)) {
    const status = ACCESS_STATUS[error.failure];
    const messages: Record<typeof error.failure, string> = {
      unauthenticated: "Sign in to continue.",
      not_found: "That resource does not exist or you do not have access to it.",
      forbidden: error.message || "Your role does not allow this action.",
    };

    return jsonError(status, error.failure, messages[error.failure]);
  }

  if (error instanceof ProjectNotReadyError) {
    return jsonError(
      422,
      "project_not_ready",
      "Fill in the required fields before starting analysis.",
      Object.fromEntries(
        error.missingFields.map((field) => [field, ["This field is required."]]),
      ),
    );
  }

  if (error instanceof EvidenceLossNotConfirmedError) {
    return jsonError(
      409,
      "evidence_loss_not_confirmed",
      `This assumption has ${error.evidenceCount} linked evidence ${
        error.evidenceCount === 1 ? "item" : "items"
      }. Deleting it will unlink them. Confirm to continue.`,
    );
  }

  // AiError already carries a user-safe message with no provider detail in it.
  if (isAiError(error)) {
    return jsonError(
      error.code === "not_configured" ? 503 : 502,
      error.code,
      error.userMessage,
    );
  }

  console.error("Unhandled route error", error);

  return jsonError(
    500,
    "internal_error",
    "Something went wrong on our side. Your data was not changed.",
  );
}
