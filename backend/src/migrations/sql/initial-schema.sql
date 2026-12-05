CREATE TABLE "institutions" (
  "id" UUID,
  "name" VARCHAR(255) NOT NULL,
  "domain" VARCHAR(255) UNIQUE,
  "settings_json" JSONB DEFAULT '{}',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_users_role" AS ENUM(''student'', ''mentor'', ''admin''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "users" (
  "id" UUID,
  "name" VARCHAR(255) NOT NULL,
  "email" VARCHAR(255) NOT NULL UNIQUE,
  "password_hash" VARCHAR(255),
  "role" "public"."enum_users_role" NOT NULL DEFAULT 'student',
  "institution_id" UUID REFERENCES "institutions" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "sap_id" VARCHAR(100) UNIQUE,
  "roll_no" VARCHAR(100),
  "branch" VARCHAR(255),
  "avatar_url" VARCHAR(500),
  "firebase_uid" VARCHAR(255) UNIQUE,
  "department" VARCHAR(255),
  "skills" JSONB DEFAULT '[]',
  "interests" JSONB DEFAULT '[]',
  "is_active" BOOLEAN DEFAULT true,
  "last_login_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "groups" (
  "id" UUID,
  "name" VARCHAR(255) NOT NULL,
  "join_code" VARCHAR(10) UNIQUE,
  "topic_id" UUID,
  "mentor_id" UUID REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "department" VARCHAR(255),
  "batch_year" INTEGER,
  "status" VARCHAR(50) DEFAULT 'forming',
  "max_members" INTEGER DEFAULT 4,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "coordinator_id" UUID REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_group_members_role_in_group" AS ENUM(''leader'', ''member''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "group_members" (
  "id" UUID,
  "group_id" UUID NOT NULL REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "role_in_group" "public"."enum_group_members_role_in_group" DEFAULT 'member',
  "status" VARCHAR(50) DEFAULT 'pending',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "topics" (
  "id" UUID,
  "group_id" UUID NOT NULL REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" VARCHAR(500) NOT NULL,
  "abstract" TEXT,
  "domain_tags" JSONB DEFAULT '[]',
  "technology_tags" JSONB DEFAULT '[]',
  "file_url" VARCHAR(500),
  "ai_scores" JSONB DEFAULT '{}',
  "ai_suggestions" JSONB DEFAULT '{}',
  "status" VARCHAR(50) DEFAULT 'pending',
  "rejection_reason" TEXT,
  "submitted_at" TIMESTAMP WITH TIME ZONE,
  "approved_at" TIMESTAMP WITH TIME ZONE,
  "approved_by" UUID REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "logbooks" (
  "id" UUID,
  "group_id" UUID NOT NULL REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "week_number" INTEGER NOT NULL,
  "title" VARCHAR(500),
  "content" TEXT NOT NULL,
  "file_url" VARCHAR(500),
  "status" VARCHAR(50) DEFAULT 'on_time',
  "submitted_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_logbook_feedback_status" AS ENUM(''approved'', ''rejected'', ''revision_requested''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "logbook_feedback" (
  "id" UUID,
  "logbook_id" UUID NOT NULL REFERENCES "logbooks" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "mentor_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "comment" TEXT NOT NULL,
  "status" "public"."enum_logbook_feedback_status" NOT NULL,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_evaluations_type" AS ENUM(''mid_term'', ''final'', ''viva'', ''presentation'', ''report''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "evaluations" (
  "id" UUID,
  "group_id" UUID NOT NULL REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "mentor_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "type" "public"."enum_evaluations_type" NOT NULL,
  "rubric_json" JSONB NOT NULL DEFAULT '{}',
  "total_score" FLOAT,
  "max_score" FLOAT DEFAULT '100',
  "ai_feedback" TEXT,
  "submitted_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_notifications_type" AS ENUM(''submission'', ''feedback'', ''approval'', ''alert'', ''system''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "notifications" (
  "id" UUID,
  "user_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "type" "public"."enum_notifications_type" NOT NULL,
  "title" VARCHAR(500) NOT NULL,
  "body" TEXT,
  "read" BOOLEAN DEFAULT false,
  "link" VARCHAR(500),
  "metadata_json" JSONB DEFAULT '{}',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "audit_logs" (
  "id" UUID,
  "user_id" UUID REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "action" VARCHAR(100) NOT NULL,
  "entity_type" VARCHAR(100),
  "entity_id" UUID,
  "metadata_json" JSONB DEFAULT '{}',
  "ip_address" VARCHAR(45),
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_ai_reports_report_type" AS ENUM(''recommendation'', ''risk_prediction'', ''feedback'', ''team_formation''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "ai_reports" (
  "id" UUID,
  "group_id" UUID REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "model_name" VARCHAR(100) NOT NULL,
  "model_version" VARCHAR(50),
  "report_type" "public"."enum_ai_reports_report_type" NOT NULL,
  "result_json" JSONB NOT NULL,
  "confidence" FLOAT,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_risk_scores_label" AS ENUM(''low'', ''medium'', ''high''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "risk_scores" (
  "id" UUID,
  "group_id" UUID NOT NULL REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "score" FLOAT NOT NULL,
  "label" "public"."enum_risk_scores_label" NOT NULL,
  "features_json" JSONB DEFAULT '{}',
  "predicted_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_meetings_status" AS ENUM(''scheduled'', ''completed'', ''cancelled''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "meetings" (
  "id" UUID,
  "group_id" UUID NOT NULL REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "mentor_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "scheduled_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "duration_minutes" INTEGER DEFAULT 30,
  "meeting_link" VARCHAR(500),
  "status" "public"."enum_meetings_status" DEFAULT 'scheduled',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "password_reset_tokens" (
  "id" UUID,
  "user_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "token_hash" VARCHAR(255) NOT NULL,
  "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "used" BOOLEAN DEFAULT false,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_problem_statements_status" AS ENUM(''draft'', ''analyzed'', ''improved'', ''submitted''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "problem_statements" (
  "id" UUID,
  "group_id" UUID REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" VARCHAR(500) NOT NULL,
  "problem_statement" TEXT NOT NULL,
  "description" TEXT,
  "domain" VARCHAR(255),
  "department" VARCHAR(255),
  "skills" JSONB DEFAULT '[]',
  "tech_stack" JSONB DEFAULT '[]',
  "team_members" JSONB DEFAULT '[]',
  "hackathon_theme" VARCHAR(255),
  "expected_users" VARCHAR(500),
  "target_audience" VARCHAR(500),
  "expected_impact" TEXT,
  "duration" VARCHAR(100),
  "status" "public"."enum_problem_statements_status" DEFAULT 'draft',
  "embedding_vector_id" VARCHAR(100),
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "recommendations" (
  "id" UUID,
  "problem_statement_id" UUID NOT NULL REFERENCES "problem_statements" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "scores_json" JSONB NOT NULL DEFAULT '{}',
  "similar_projects_json" JSONB DEFAULT '[]',
  "ai_suggestions_json" JSONB DEFAULT '{}',
  "sdg_alignment" JSONB DEFAULT '[]',
  "keywords" JSONB DEFAULT '[]',
  "domain_analysis_json" JSONB DEFAULT '{}',
  "warnings_json" JSONB DEFAULT '[]',
  "version" INTEGER DEFAULT 1,
  "model_version" VARCHAR(50) DEFAULT '2.0-hybrid-embedding',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "previous_projects" (
  "id" UUID,
  "title" VARCHAR(500) NOT NULL,
  "description" TEXT,
  "domain" VARCHAR(255),
  "tech_stack" JSONB DEFAULT '[]',
  "hackathon_name" VARCHAR(255),
  "year" INTEGER,
  "outcome" VARCHAR(100),
  "embedding_id" VARCHAR(100),
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_recommendation_history_action" AS ENUM(''analyzed'', ''improved'', ''rescored'', ''submitted''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "recommendation_history" (
  "id" UUID,
  "recommendation_id" UUID REFERENCES "recommendations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "problem_statement_id" UUID REFERENCES "problem_statements" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "action" "public"."enum_recommendation_history_action" NOT NULL,
  "scores_snapshot" JSONB DEFAULT '{}',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "model_registry" (
  "id" UUID,
  "model_name" VARCHAR(100) NOT NULL,
  "version" VARCHAR(50) NOT NULL,
  "model_type" VARCHAR(50),
  "metrics" JSONB DEFAULT '{}',
  "file_path" VARCHAR(500),
  "is_active" BOOLEAN DEFAULT false,
  "trained_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE TABLE "experiment_logs" (
  "id" UUID,
  "experiment_name" VARCHAR(255) NOT NULL,
  "model_name" VARCHAR(100),
  "parameters" JSONB DEFAULT '{}',
  "metrics" JSONB DEFAULT '{}',
  "status" VARCHAR(50) DEFAULT 'running',
  "duration_seconds" FLOAT,
  "dataset_size" INTEGER,
  "run_date" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_plagiarism_reports_document_type" AS ENUM(''problem_statement'', ''proposal'', ''report'', ''logbook'', ''thesis''); EXCEPTION WHEN duplicate_object THEN null; END';

DO 'BEGIN CREATE TYPE "public"."enum_plagiarism_reports_risk_level" AS ENUM(''none'', ''low'', ''medium'', ''high'', ''critical''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "plagiarism_reports" (
  "id" UUID,
  "group_id" UUID REFERENCES "groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "student_id" UUID REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "document_type" "public"."enum_plagiarism_reports_document_type" NOT NULL,
  "source_text" TEXT NOT NULL,
  "overall_similarity" FLOAT NOT NULL DEFAULT '0',
  "risk_level" "public"."enum_plagiarism_reports_risk_level" DEFAULT 'none',
  "matched_projects" JSONB DEFAULT '[]',
  "highlighted_sections" JSONB DEFAULT '[]',
  "recommendations" JSONB DEFAULT '[]',
  "model_version" VARCHAR(50),
  "analyzed_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_model_training_runs_status" AS ENUM(''training'', ''completed'', ''failed'', ''promoted'', ''rolled_back''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "model_training_runs" (
  "id" UUID,
  "model_name" VARCHAR(100) NOT NULL,
  "version" VARCHAR(50) NOT NULL,
  "model_type" VARCHAR(50),
  "hyperparameters" JSONB DEFAULT '{}',
  "metrics" JSONB DEFAULT '{}',
  "confusion_matrix" JSONB DEFAULT '[]',
  "feature_importances" JSONB DEFAULT '{}',
  "dataset_size" INTEGER,
  "training_duration_seconds" FLOAT,
  "file_path" VARCHAR(500),
  "status" "public"."enum_model_training_runs_status" DEFAULT 'training',
  "is_active" BOOLEAN DEFAULT false,
  "promoted_at" TIMESTAMP WITH TIME ZONE,
  "trained_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_feature_store_entity_type" AS ENUM(''group'', ''student'', ''project''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "feature_store" (
  "id" UUID,
  "entity_type" "public"."enum_feature_store_entity_type" NOT NULL,
  "entity_id" UUID NOT NULL,
  "feature_name" VARCHAR(100) NOT NULL,
  "feature_value" FLOAT,
  "feature_json" JSONB,
  "computed_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE INDEX "feature_store_entity_type_entity_id" ON "feature_store" ("entity_type", "entity_id");

CREATE UNIQUE INDEX "feature_store_entity_type_entity_id_feature_name" ON "feature_store" ("entity_type", "entity_id", "feature_name");

DO 'BEGIN CREATE TYPE "public"."enum_ai_notifications_trigger_type" AS ENUM(''high_risk'', ''plagiarism_detected'', ''recommendation_updated'', ''evaluation_completed'', ''feedback_received'', ''performance_drop'', ''deadline_approaching'', ''model_retrained''); EXCEPTION WHEN duplicate_object THEN null; END';

DO 'BEGIN CREATE TYPE "public"."enum_ai_notifications_severity" AS ENUM(''info'', ''warning'', ''critical''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "ai_notifications" (
  "id" UUID,
  "trigger_type" "public"."enum_ai_notifications_trigger_type" NOT NULL,
  "entity_type" VARCHAR(50),
  "entity_id" UUID,
  "severity" "public"."enum_ai_notifications_severity" DEFAULT 'info',
  "payload" JSONB DEFAULT '{}',
  "recipients" JSONB DEFAULT '[]',
  "dispatched" BOOLEAN DEFAULT false,
  "dispatched_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

DO 'BEGIN CREATE TYPE "public"."enum_project_embeddings_project_type" AS ENUM(''topic'', ''previous_project'', ''problem_statement'', ''research_paper''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "project_embeddings" (
  "id" UUID,
  "project_type" "public"."enum_project_embeddings_project_type" NOT NULL,
  "project_id" UUID NOT NULL,
  "faiss_index_id" INTEGER,
  "embedding_model" VARCHAR(100) DEFAULT 'all-MiniLM-L6-v2',
  "metadata" JSONB DEFAULT '{}',
  "indexed_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "project_embeddings_project_type_project_id" ON "project_embeddings" ("project_type", "project_id");

DO 'BEGIN CREATE TYPE "public"."enum_semester_snapshots_snapshot_type" AS ENUM(''projects'', ''evaluations'', ''risk_scores'', ''feedback'', ''full''); EXCEPTION WHEN duplicate_object THEN null; END';

CREATE TABLE "semester_snapshots" (
  "id" UUID,
  "semester" VARCHAR(50) NOT NULL,
  "academic_year" VARCHAR(20) NOT NULL,
  "snapshot_type" "public"."enum_semester_snapshots_snapshot_type" NOT NULL,
  "data" JSONB NOT NULL,
  "record_count" INTEGER,
  "snapshot_at" TIMESTAMP WITH TIME ZONE,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY ("id"));
