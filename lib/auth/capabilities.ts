import { WorkspaceRole } from "@/lib/generated/prisma/enums";

/**
 * The role matrix from spec.md section 5, expressed as capabilities rather than
 * role checks scattered through call sites. Route handlers name the capability
 * they need; only this file knows which roles hold it.
 */
export const CAPABILITIES = [
  "workspace.manage",
  "workspace.manage_members",
  "workspace.transfer_ownership",
  "workspace.manage_billing",
  "project.view",
  "project.create",
  "project.edit",
  "project.archive",
  "project.delete",
  "research.run",
  "evidence.write",
  "experiment.write",
  "result.record",
  "comment.write",
  "score.recalculate",
  "decision.confirm",
  "export.create",
  "export.view",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

const VIEWER: readonly Capability[] = ["project.view", "export.view"];

/**
 * Editors get `decision.confirm` even though spec.md section 5 lists it only
 * under Owner. Section 6.10 requires the person recording an experiment result
 * to confirm material score changes, and recording results is an editor
 * capability — without this an editor could enter a result but never complete
 * the flow. Viewers remain excluded, matching "cannot change scores or
 * evidence".
 */
const EDITOR: readonly Capability[] = [
  ...VIEWER,
  "project.edit",
  "research.run",
  "evidence.write",
  "experiment.write",
  "result.record",
  "comment.write",
  "score.recalculate",
  "decision.confirm",
  "export.create",
];

const ADMIN: readonly Capability[] = [
  ...EDITOR,
  "workspace.manage_members",
  "project.create",
  "project.archive",
  "project.delete",
];

const OWNER: readonly Capability[] = [
  ...ADMIN,
  "workspace.manage",
  "workspace.transfer_ownership",
  "workspace.manage_billing",
];

const ROLE_CAPABILITIES: Record<WorkspaceRole, ReadonlySet<Capability>> = {
  [WorkspaceRole.owner]: new Set(OWNER),
  [WorkspaceRole.admin]: new Set(ADMIN),
  [WorkspaceRole.editor]: new Set(EDITOR),
  [WorkspaceRole.viewer]: new Set(VIEWER),
};

export function roleHasCapability(
  role: WorkspaceRole,
  capability: Capability,
): boolean {
  return ROLE_CAPABILITIES[role].has(capability);
}

export function capabilitiesForRole(
  role: WorkspaceRole,
): ReadonlySet<Capability> {
  return ROLE_CAPABILITIES[role];
}
