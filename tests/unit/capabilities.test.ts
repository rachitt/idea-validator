import { describe, expect, it } from "vitest";

import {
  CAPABILITIES,
  capabilitiesForRole,
  roleHasCapability,
} from "@/lib/auth/capabilities";
import { WorkspaceRole } from "@/lib/generated/prisma/enums";

describe("role capabilities", () => {
  it("gives the owner every capability", () => {
    for (const capability of CAPABILITIES) {
      expect(roleHasCapability(WorkspaceRole.owner, capability)).toBe(true);
    }
  });

  it("withholds workspace ownership and billing from admins", () => {
    expect(
      roleHasCapability(WorkspaceRole.admin, "workspace.transfer_ownership"),
    ).toBe(false);
    expect(
      roleHasCapability(WorkspaceRole.admin, "workspace.manage_billing"),
    ).toBe(false);
    expect(roleHasCapability(WorkspaceRole.admin, "workspace.manage")).toBe(
      false,
    );
  });

  it("lets admins manage members and projects", () => {
    expect(
      roleHasCapability(WorkspaceRole.admin, "workspace.manage_members"),
    ).toBe(true);
    expect(roleHasCapability(WorkspaceRole.admin, "project.delete")).toBe(true);
    expect(roleHasCapability(WorkspaceRole.admin, "research.run")).toBe(true);
  });

  it("lets editors do project work but not create or delete projects", () => {
    expect(roleHasCapability(WorkspaceRole.editor, "project.edit")).toBe(true);
    expect(roleHasCapability(WorkspaceRole.editor, "evidence.write")).toBe(true);
    expect(roleHasCapability(WorkspaceRole.editor, "result.record")).toBe(true);

    expect(roleHasCapability(WorkspaceRole.editor, "project.create")).toBe(
      false,
    );
    expect(roleHasCapability(WorkspaceRole.editor, "project.delete")).toBe(
      false,
    );
    expect(
      roleHasCapability(WorkspaceRole.editor, "workspace.manage_members"),
    ).toBe(false);
  });

  it("keeps viewers read-only", () => {
    // spec.md section 5: a viewer "cannot change scores or evidence".
    expect(roleHasCapability(WorkspaceRole.viewer, "project.view")).toBe(true);
    expect(roleHasCapability(WorkspaceRole.viewer, "export.view")).toBe(true);

    expect(roleHasCapability(WorkspaceRole.viewer, "evidence.write")).toBe(
      false,
    );
    expect(roleHasCapability(WorkspaceRole.viewer, "score.recalculate")).toBe(
      false,
    );
    expect(roleHasCapability(WorkspaceRole.viewer, "project.edit")).toBe(false);
    expect(roleHasCapability(WorkspaceRole.viewer, "decision.confirm")).toBe(
      false,
    );
  });

  it("nests roles so each level is a superset of the one below", () => {
    const viewer = capabilitiesForRole(WorkspaceRole.viewer);
    const editor = capabilitiesForRole(WorkspaceRole.editor);
    const admin = capabilitiesForRole(WorkspaceRole.admin);
    const owner = capabilitiesForRole(WorkspaceRole.owner);

    for (const capability of viewer) {
      expect(editor.has(capability)).toBe(true);
    }
    for (const capability of editor) {
      expect(admin.has(capability)).toBe(true);
    }
    for (const capability of admin) {
      expect(owner.has(capability)).toBe(true);
    }
  });
});
