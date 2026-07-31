import { describe, expect, it } from "vitest";

import { signUpSchema } from "@/lib/validation/auth";
import {
  createProjectSchema,
  missingAnalysisFields,
  updateProjectSchema,
} from "@/lib/validation/project";

describe("sign-up validation", () => {
  it("normalises email casing and whitespace", () => {
    const result = signUpSchema.parse({
      name: "  Ada Lovelace  ",
      email: "  ADA@Example.TEST ",
      password: "correct horse battery",
    });

    expect(result.email).toBe("ada@example.test");
    expect(result.name).toBe("Ada Lovelace");
  });

  it("rejects short passwords", () => {
    const result = signUpSchema.safeParse({
      name: "Ada",
      email: "ada@example.test",
      password: "short",
    });

    expect(result.success).toBe(false);
  });
});

describe("project validation", () => {
  it("requires only a name to save a draft", () => {
    const result = createProjectSchema.safeParse({
      workspaceId: "ws_1",
      name: "Prospect intelligence",
    });

    expect(result.success).toBe(true);
  });

  it("turns empty optional fields into null rather than empty strings", () => {
    const result = createProjectSchema.parse({
      workspaceId: "ws_1",
      name: "Prospect intelligence",
      problem: "   ",
    });

    expect(result.problem).toBeNull();
  });

  it("rejects a project with no name", () => {
    const result = createProjectSchema.safeParse({
      workspaceId: "ws_1",
      name: "  ",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an unknown status on update", () => {
    const result = updateProjectSchema.safeParse({ status: "shipped" });
    expect(result.success).toBe(false);
  });
});

describe("analysis readiness", () => {
  it("names every field spec.md 6.1 requires before analysis", () => {
    expect(
      missingAnalysisFields({
        targetCustomer: null,
        problem: null,
        proposedSolution: null,
      }),
    ).toEqual(["targetCustomer", "problem", "proposedSolution"]);
  });

  it("treats whitespace as missing", () => {
    expect(
      missingAnalysisFields({
        targetCustomer: "Agencies",
        problem: "   ",
        proposedSolution: "A scoring tool",
      }),
    ).toEqual(["problem"]);
  });

  it("returns nothing when the project is complete", () => {
    expect(
      missingAnalysisFields({
        targetCustomer: "Agencies",
        problem: "Prospecting takes hours",
        proposedSolution: "A scoring tool",
      }),
    ).toEqual([]);
  });
});
