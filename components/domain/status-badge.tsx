import {
  CircleCheck,
  CircleDashed,
  CircleHelp,
  CircleSlash,
  CircleX,
  FlaskConical,
  Minus,
  Pause,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  ASSUMPTION_STATUS_LABEL,
  ASSUMPTION_STATUS_TONE,
  EVIDENCE_STANCE_LABEL,
  EVIDENCE_STANCE_TONE,
  EXPERIMENT_STATUS_LABEL,
  EXPERIMENT_STATUS_TONE,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_TONE,
} from "@/lib/domain/labels";
import type {
  AssumptionStatus,
  EvidenceStance,
  ExperimentStatus,
  ProjectStatus,
} from "@/lib/generated/prisma/enums";

/**
 * Each status renders as icon + word + colour. Removing the colour must never
 * remove the meaning (design.md, "Color semantics").
 */

const PROJECT_ICON: Record<ProjectStatus, React.ReactNode> = {
  draft: <CircleDashed aria-hidden="true" />,
  analyzing: <FlaskConical aria-hidden="true" />,
  active: <CircleDashed aria-hidden="true" />,
  paused: <Pause aria-hidden="true" />,
  validated_for_pilot: <CircleCheck aria-hidden="true" />,
  invalidated: <CircleX aria-hidden="true" />,
  archived: <CircleSlash aria-hidden="true" />,
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <Badge tone={PROJECT_STATUS_TONE[status]} icon={PROJECT_ICON[status]}>
      {PROJECT_STATUS_LABEL[status]}
    </Badge>
  );
}

const ASSUMPTION_ICON: Record<AssumptionStatus, React.ReactNode> = {
  unverified: <CircleHelp aria-hidden="true" />,
  testing: <FlaskConical aria-hidden="true" />,
  partially_supported: <CircleDashed aria-hidden="true" />,
  supported: <CircleCheck aria-hidden="true" />,
  contradicted: <CircleX aria-hidden="true" />,
  invalidated: <CircleSlash aria-hidden="true" />,
};

export function AssumptionStatusBadge({
  status,
}: {
  status: AssumptionStatus;
}) {
  return (
    <Badge tone={ASSUMPTION_STATUS_TONE[status]} icon={ASSUMPTION_ICON[status]}>
      {ASSUMPTION_STATUS_LABEL[status]}
    </Badge>
  );
}

const STANCE_ICON: Record<EvidenceStance, React.ReactNode> = {
  supporting: <CircleCheck aria-hidden="true" />,
  contradicting: <CircleX aria-hidden="true" />,
  neutral: <Minus aria-hidden="true" />,
};

export function EvidenceStanceBadge({ stance }: { stance: EvidenceStance }) {
  return (
    <Badge tone={EVIDENCE_STANCE_TONE[stance]} icon={STANCE_ICON[stance]}>
      {EVIDENCE_STANCE_LABEL[stance]}
    </Badge>
  );
}

export function ExperimentStatusBadge({
  status,
}: {
  status: ExperimentStatus;
}) {
  return (
    <Badge tone={EXPERIMENT_STATUS_TONE[status]}>
      {EXPERIMENT_STATUS_LABEL[status]}
    </Badge>
  );
}
