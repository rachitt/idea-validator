"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isAccessError } from "@/lib/auth/errors";
import { requireSessionUserId } from "@/lib/auth/session";
import {
  ProjectNotReadyError,
  confirmIdeaSummary,
} from "@/lib/projects/service";

export type ConfirmSummaryState = { error?: string };

const schema = z.object({
  projectId: z.string().min(1),
  ideaSummary: z
    .string()
    .trim()
    .min(1, "The summary cannot be empty.")
    .max(4000, "Keep the summary to 4000 characters or fewer."),
});

export async function confirmIdeaSummaryAction(
  _previous: ConfirmSummaryState,
  formData: FormData,
): Promise<ConfirmSummaryState> {
  const parsed = schema.safeParse({
    projectId: formData.get("projectId"),
    ideaSummary: formData.get("ideaSummary"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const userId = await requireSessionUserId();
    await confirmIdeaSummary(userId, parsed.data.projectId, parsed.data.ideaSummary);
  } catch (error) {
    if (error instanceof ProjectNotReadyError) {
      return {
        error:
          "Fill in the target customer, problem, and proposed solution before confirming.",
      };
    }

    if (isAccessError(error)) {
      return {
        error:
          error.failure === "forbidden"
            ? "Your role does not allow editing this project."
            : "That project does not exist or you do not have access to it.",
      };
    }

    console.error("confirmIdeaSummaryAction failed", error);
    return {
      error: "The summary could not be saved. Your project was not changed.",
    };
  }

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return {};
}
