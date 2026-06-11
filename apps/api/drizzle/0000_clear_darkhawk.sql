CREATE TYPE "public"."assessment_phase" AS ENUM('NOT_STARTED', 'NAME_CAPTURE', 'ROLE_CAPTURE', 'PRIORITIES_CAPTURE', 'TASK_COLLECTION', 'TASK_SCORING', 'MATRIX_REVIEW', 'RECOMMENDATIONS', 'FEEDBACK_LOOP', 'COMPLETE');--> statement-breakpoint
CREATE TYPE "public"."assessment_status" AS ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETE');--> statement-breakpoint
CREATE TYPE "public"."chat_role" AS ENUM('user', 'assistant', 'system');--> statement-breakpoint
CREATE TYPE "public"."matrix_adjustment_source" AS ENUM('drag', 'chat', 'agent');--> statement-breakpoint
CREATE TYPE "public"."outcome_status" AS ENUM('offloaded', 'automated', 'ignored', 'in_progress', 'completed');--> statement-breakpoint
CREATE TYPE "public"."recommendation_type" AS ENUM('delegate', 'automate', 'focus', 'defer');--> statement-breakpoint
CREATE TYPE "public"."task_horizon" AS ENUM('short', 'medium', 'long', 'very_long');--> statement-breakpoint
CREATE TYPE "public"."task_source" AS ENUM('manual', 'calendar', 'slack', 'email');--> statement-breakpoint
CREATE TABLE "assessment_context" (
	"assessment_id" uuid PRIMARY KEY NOT NULL,
	"user_name" varchar(100),
	"role" text,
	"seniority_level" varchar(50),
	"quarterly_priorities" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"quarter_label" varchar(20) NOT NULL,
	"status" "assessment_status" DEFAULT 'NOT_STARTED' NOT NULL,
	"current_phase" "assessment_phase" DEFAULT 'NOT_STARTED' NOT NULL,
	"agent_id" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"role" "chat_role" NOT NULL,
	"content" text NOT NULL,
	"phase" "assessment_phase" NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_hints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"hint_text" text NOT NULL,
	"source_assessment_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matrix_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"assessment_id" uuid NOT NULL,
	"matrix_x_before" numeric(4, 3),
	"matrix_y_before" numeric(4, 3),
	"matrix_x_after" numeric(4, 3) NOT NULL,
	"matrix_y_after" numeric(4, 3) NOT NULL,
	"source" "matrix_adjustment_source" DEFAULT 'drag' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outcome_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recommendation_id" uuid NOT NULL,
	"status" "outcome_status" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"type" "recommendation_type" NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"source" "task_source" DEFAULT 'manual' NOT NULL,
	"horizon" "task_horizon",
	"strategicness" numeric(4, 3),
	"relevance" numeric(4, 3),
	"matrix_x" numeric(4, 3),
	"matrix_y" numeric(4, 3),
	"user_adjusted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"name" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "assessment_context" ADD CONSTRAINT "assessment_context_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_hints" ADD CONSTRAINT "learning_hints_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_hints" ADD CONSTRAINT "learning_hints_source_assessment_id_assessments_id_fk" FOREIGN KEY ("source_assessment_id") REFERENCES "public"."assessments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matrix_adjustments" ADD CONSTRAINT "matrix_adjustments_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matrix_adjustments" ADD CONSTRAINT "matrix_adjustments_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outcome_logs" ADD CONSTRAINT "outcome_logs_recommendation_id_recommendations_id_fk" FOREIGN KEY ("recommendation_id") REFERENCES "public"."recommendations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assessments_user_quarter_idx" ON "assessments" USING btree ("user_id","quarter_label");--> statement-breakpoint
CREATE INDEX "assessments_user_status_idx" ON "assessments" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "chat_messages_assessment_created_idx" ON "chat_messages" USING btree ("assessment_id","created_at");--> statement-breakpoint
CREATE INDEX "matrix_adjustments_assessment_created_idx" ON "matrix_adjustments" USING btree ("assessment_id","created_at");--> statement-breakpoint
CREATE INDEX "tasks_assessment_id_idx" ON "tasks" USING btree ("assessment_id");