-- CreateEnum
CREATE TYPE "WorkspaceRole" AS ENUM ('owner', 'admin', 'editor', 'viewer');

-- CreateEnum
CREATE TYPE "WorkspacePlan" AS ENUM ('free', 'pro', 'team');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('draft', 'analyzing', 'active', 'paused', 'validated_for_pilot', 'invalidated', 'archived');

-- CreateEnum
CREATE TYPE "AssumptionCategory" AS ENUM ('problem', 'customer', 'buyer', 'solution', 'pricing', 'distribution', 'competition', 'retention', 'technical_feasibility', 'economics', 'founder_advantage', 'regulatory', 'other');

-- CreateEnum
CREATE TYPE "AssumptionSource" AS ENUM ('founder', 'ai', 'collaborator');

-- CreateEnum
CREATE TYPE "AssumptionStatus" AS ENUM ('unverified', 'testing', 'partially_supported', 'supported', 'contradicted', 'invalidated');

-- CreateEnum
CREATE TYPE "EvidenceStance" AS ENUM ('supporting', 'contradicting', 'neutral');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('payment', 'deposit', 'pilot', 'repeated_usage', 'referral', 'demo_request', 'signup', 'customer_interview', 'survey', 'public_discussion', 'review', 'competitor_data', 'market_report', 'search_trend', 'founder_observation', 'other');

-- CreateEnum
CREATE TYPE "EvidenceStrength" AS ENUM ('very_weak', 'weak', 'medium', 'strong', 'very_strong');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('unverified', 'verified', 'disputed', 'rejected');

-- CreateEnum
CREATE TYPE "FreshnessStatus" AS ENUM ('current', 'aging', 'stale', 'unknown');

-- CreateEnum
CREATE TYPE "ResearchRunStatus" AS ENUM ('queued', 'running', 'partial', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "AgentType" AS ENUM ('intake', 'assumption_analyst', 'market_research', 'competitor_analyst', 'skeptical_investor', 'customer_advocate', 'distribution_analyst', 'technical_feasibility', 'economics_analyst', 'synthesis', 'experiment_designer');

-- CreateEnum
CREATE TYPE "AgentRunStatus" AS ENUM ('queued', 'running', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "ExperimentStatus" AS ENUM ('draft', 'ready', 'running', 'completed', 'inconclusive', 'cancelled');

-- CreateEnum
CREATE TYPE "ExperimentMethod" AS ENUM ('customer_interview', 'problem_interview', 'concierge_test', 'payment_test', 'deposit_test', 'landing_page_test', 'fake_door_test', 'prototype_usability_test', 'manual_service_pilot', 'outbound_response_test', 'pricing_test', 'retention_test', 'other');

-- CreateEnum
CREATE TYPE "ExperimentOutcome" AS ENUM ('supports', 'contradicts', 'inconclusive');

-- CreateEnum
CREATE TYPE "ScoreDimension" AS ENUM ('problem_severity', 'problem_frequency', 'current_spending', 'buyer_clarity', 'market_accessibility', 'differentiation', 'technical_feasibility', 'distribution_feasibility', 'retention_potential', 'founder_advantage', 'evidence_confidence');

-- CreateEnum
CREATE TYPE "Recommendation" AS ENUM ('insufficient_evidence', 'clarify_problem', 'narrow_customer', 'test_willingness_to_pay', 'test_distribution', 'run_concierge_pilot', 'build_prototype', 'proceed_to_pilot', 'pause', 'invalidate');

-- CreateEnum
CREATE TYPE "DecisionType" AS ENUM ('idea_summary_confirmed', 'assumption_edited', 'research_completed', 'score_changed', 'experiment_completed', 'recommendation_changed', 'project_status_changed', 'evidence_rejected', 'correction');

-- CreateEnum
CREATE TYPE "DecisionActor" AS ENUM ('user', 'ai', 'system');

-- CreateEnum
CREATE TYPE "ExportFormat" AS ENUM ('markdown', 'pdf', 'csv');

-- CreateEnum
CREATE TYPE "ExportStatus" AS ENUM ('queued', 'running', 'completed', 'failed', 'expired');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "email_verified" TIMESTAMP(3),
    "password_hash" TEXT,
    "avatar_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "session_token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "workspaces" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "plan" "WorkspacePlan" NOT NULL DEFAULT 'free',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspace_members" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "WorkspaceRole" NOT NULL DEFAULT 'editor',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workspace_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "ProjectStatus" NOT NULL DEFAULT 'draft',
    "idea_summary" TEXT,
    "idea_summary_confirmed_at" TIMESTAMP(3),
    "target_customer" TEXT,
    "buyer" TEXT,
    "problem" TEXT,
    "proposed_solution" TEXT,
    "current_alternative" TEXT,
    "pricing_hypothesis" TEXT,
    "distribution_hypothesis" TEXT,
    "founder_advantage" TEXT,
    "current_evidence_summary" TEXT,
    "opportunity_score" INTEGER,
    "evidence_confidence" INTEGER,
    "recommendation" "Recommendation",
    "recommendation_rationale" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "archived_at" TIMESTAMP(3),

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assumptions" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "category" "AssumptionCategory" NOT NULL,
    "source" "AssumptionSource" NOT NULL DEFAULT 'ai',
    "importance_score" INTEGER NOT NULL DEFAULT 50,
    "uncertainty_score" INTEGER NOT NULL DEFAULT 50,
    "dependency_score" INTEGER NOT NULL DEFAULT 50,
    "risk_score" INTEGER NOT NULL DEFAULT 0,
    "risk_formula_version" TEXT NOT NULL DEFAULT 'v1',
    "status" "AssumptionStatus" NOT NULL DEFAULT 'unverified',
    "confidence" INTEGER NOT NULL DEFAULT 0,
    "rationale" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assumptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "assumption_id" TEXT,
    "type" "EvidenceType" NOT NULL,
    "stance" "EvidenceStance" NOT NULL,
    "claim" TEXT NOT NULL,
    "summary" TEXT,
    "excerpt" TEXT,
    "source_url" TEXT,
    "source_title" TEXT,
    "source_author" TEXT,
    "published_at" TIMESTAMP(3),
    "collected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "strength" "EvidenceStrength" NOT NULL DEFAULT 'weak',
    "relevance_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "freshness_status" "FreshnessStatus" NOT NULL DEFAULT 'unknown',
    "entered_by" TEXT,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'unverified',
    "research_run_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_runs" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "status" "ResearchRunStatus" NOT NULL DEFAULT 'queued',
    "scope" JSONB,
    "workflow_version" TEXT NOT NULL DEFAULT 'v1',
    "model" TEXT,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "error_code" TEXT,
    "error_message" TEXT,
    "source_count" INTEGER NOT NULL DEFAULT 0,
    "accepted_evidence_count" INTEGER NOT NULL DEFAULT 0,
    "rejected_evidence_count" INTEGER NOT NULL DEFAULT 0,
    "token_usage" INTEGER NOT NULL DEFAULT 0,
    "estimated_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "locked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_runs" (
    "id" TEXT NOT NULL,
    "research_run_id" TEXT NOT NULL,
    "agent_type" "AgentType" NOT NULL,
    "status" "AgentRunStatus" NOT NULL DEFAULT 'queued',
    "input_json" JSONB,
    "output_json" JSONB,
    "prompt_version" TEXT NOT NULL DEFAULT 'v1',
    "model" TEXT,
    "tool_calls_json" JSONB,
    "token_usage" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "error_code" TEXT,

    CONSTRAINT "agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analyses" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "research_run_id" TEXT,
    "supporting_argument" TEXT NOT NULL,
    "skeptical_argument" TEXT NOT NULL,
    "unresolved_questions" JSONB NOT NULL,
    "strategic_options_json" JSONB NOT NULL,
    "recommendation" "Recommendation" NOT NULL,
    "confidence" INTEGER NOT NULL,
    "cited_evidence_ids" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiments" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "assumption_id" TEXT,
    "title" TEXT NOT NULL,
    "hypothesis" TEXT NOT NULL,
    "participant_profile" TEXT NOT NULL,
    "method" "ExperimentMethod" NOT NULL,
    "instructions" TEXT NOT NULL,
    "success_threshold" TEXT NOT NULL,
    "failure_threshold" TEXT NOT NULL,
    "interpretation_rules" TEXT,
    "timebox_days" INTEGER NOT NULL,
    "estimated_effort" TEXT,
    "estimated_cost" DECIMAL(10,2),
    "expected_evidence_strength" "EvidenceStrength" NOT NULL,
    "status" "ExperimentStatus" NOT NULL DEFAULT 'draft',
    "owner_id" TEXT,
    "start_date" TIMESTAMP(3),
    "due_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "experiments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiment_results" (
    "id" TEXT NOT NULL,
    "experiment_id" TEXT NOT NULL,
    "participant_or_source" TEXT NOT NULL,
    "observed_behavior" TEXT NOT NULL,
    "quantitative_result_json" JSONB,
    "qualitative_notes" TEXT,
    "outcome" "ExperimentOutcome" NOT NULL,
    "evidence_strength" "EvidenceStrength" NOT NULL,
    "confidence" INTEGER NOT NULL,
    "attachment_url" TEXT,
    "recorded_by" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "experiment_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "score_snapshots" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "dimension" "ScoreDimension" NOT NULL,
    "score" INTEGER NOT NULL,
    "rationale" TEXT NOT NULL,
    "supporting_evidence_ids" JSONB NOT NULL,
    "contradicting_evidence_ids" JSONB NOT NULL,
    "formula_version" TEXT NOT NULL DEFAULT 'v1',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "score_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decision_log_entries" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "decision_type" "DecisionType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "rationale" TEXT,
    "evidence_ids" JSONB NOT NULL,
    "previous_state_json" JSONB,
    "new_state_json" JSONB,
    "suggested_by" "DecisionActor" NOT NULL DEFAULT 'system',
    "confirmed_by" TEXT,
    "corrects_entry_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decision_log_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exports" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "format" "ExportFormat" NOT NULL,
    "status" "ExportStatus" NOT NULL DEFAULT 'queued',
    "storage_url" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),

    CONSTRAINT "exports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_provider_provider_account_id_key" ON "accounts"("provider", "provider_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_identifier_token_key" ON "verification_tokens"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "workspaces_slug_key" ON "workspaces"("slug");

-- CreateIndex
CREATE INDEX "workspaces_owner_id_idx" ON "workspaces"("owner_id");

-- CreateIndex
CREATE INDEX "workspace_members_user_id_idx" ON "workspace_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_members_workspace_id_user_id_key" ON "workspace_members"("workspace_id", "user_id");

-- CreateIndex
CREATE INDEX "projects_workspace_id_status_idx" ON "projects"("workspace_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "projects_workspace_id_slug_key" ON "projects"("workspace_id", "slug");

-- CreateIndex
CREATE INDEX "assumptions_project_id_risk_score_idx" ON "assumptions"("project_id", "risk_score");

-- CreateIndex
CREATE INDEX "evidence_project_id_stance_idx" ON "evidence"("project_id", "stance");

-- CreateIndex
CREATE INDEX "evidence_assumption_id_idx" ON "evidence"("assumption_id");

-- CreateIndex
CREATE INDEX "research_runs_project_id_status_idx" ON "research_runs"("project_id", "status");

-- CreateIndex
CREATE INDEX "research_runs_status_locked_at_idx" ON "research_runs"("status", "locked_at");

-- CreateIndex
CREATE INDEX "agent_runs_research_run_id_agent_type_idx" ON "agent_runs"("research_run_id", "agent_type");

-- CreateIndex
CREATE INDEX "analyses_project_id_created_at_idx" ON "analyses"("project_id", "created_at");

-- CreateIndex
CREATE INDEX "experiments_project_id_status_idx" ON "experiments"("project_id", "status");

-- CreateIndex
CREATE INDEX "experiments_assumption_id_idx" ON "experiments"("assumption_id");

-- CreateIndex
CREATE INDEX "experiment_results_experiment_id_idx" ON "experiment_results"("experiment_id");

-- CreateIndex
CREATE INDEX "score_snapshots_project_id_dimension_created_at_idx" ON "score_snapshots"("project_id", "dimension", "created_at");

-- CreateIndex
CREATE INDEX "decision_log_entries_project_id_created_at_idx" ON "decision_log_entries"("project_id", "created_at");

-- CreateIndex
CREATE INDEX "exports_project_id_created_at_idx" ON "exports"("project_id", "created_at");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assumptions" ADD CONSTRAINT "assumptions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_assumption_id_fkey" FOREIGN KEY ("assumption_id") REFERENCES "assumptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_research_run_id_fkey" FOREIGN KEY ("research_run_id") REFERENCES "research_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_runs" ADD CONSTRAINT "research_runs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_research_run_id_fkey" FOREIGN KEY ("research_run_id") REFERENCES "research_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_research_run_id_fkey" FOREIGN KEY ("research_run_id") REFERENCES "research_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_assumption_id_fkey" FOREIGN KEY ("assumption_id") REFERENCES "assumptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_results" ADD CONSTRAINT "experiment_results_experiment_id_fkey" FOREIGN KEY ("experiment_id") REFERENCES "experiments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_results" ADD CONSTRAINT "experiment_results_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "score_snapshots" ADD CONSTRAINT "score_snapshots_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decision_log_entries" ADD CONSTRAINT "decision_log_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decision_log_entries" ADD CONSTRAINT "decision_log_entries_confirmed_by_fkey" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decision_log_entries" ADD CONSTRAINT "decision_log_entries_corrects_entry_id_fkey" FOREIGN KEY ("corrects_entry_id") REFERENCES "decision_log_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exports" ADD CONSTRAINT "exports_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exports" ADD CONSTRAINT "exports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
