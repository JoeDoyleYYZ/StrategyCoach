import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const assessmentStatusEnum = pgEnum("assessment_status", [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETE",
]);

export const assessmentPhaseEnum = pgEnum("assessment_phase", [
  "NOT_STARTED",
  "NAME_CAPTURE",
  "ROLE_CAPTURE",
  "PRIORITIES_CAPTURE",
  "TASK_COLLECTION",
  "TASK_SCORING",
  "MATRIX_REVIEW",
  "RECOMMENDATIONS",
  "FEEDBACK_LOOP",
  "COMPLETE",
]);

export const taskSourceEnum = pgEnum("task_source", [
  "manual",
  "calendar",
  "slack",
  "email",
]);

export const taskHorizonEnum = pgEnum("task_horizon", [
  "short",
  "medium",
  "long",
  "very_long",
]);

export const chatRoleEnum = pgEnum("chat_role", ["user", "assistant", "system"]);

export const matrixAdjustmentSourceEnum = pgEnum("matrix_adjustment_source", [
  "drag",
  "chat",
  "agent",
]);

export const recommendationTypeEnum = pgEnum("recommendation_type", [
  "delegate",
  "automate",
  "focus",
  "defer",
]);

export const outcomeStatusEnum = pgEnum("outcome_status", [
  "offloaded",
  "automated",
  "ignored",
  "in_progress",
  "completed",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 100 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    quarterLabel: varchar("quarter_label", { length: 20 }).notNull(),
    status: assessmentStatusEnum("status").notNull().default("NOT_STARTED"),
    currentPhase: assessmentPhaseEnum("current_phase")
      .notNull()
      .default("NOT_STARTED"),
    agentId: varchar("agent_id", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("assessments_user_quarter_idx").on(table.userId, table.quarterLabel),
    index("assessments_user_status_idx").on(table.userId, table.status),
  ],
);

export const assessmentContext = pgTable("assessment_context", {
  assessmentId: uuid("assessment_id")
    .primaryKey()
    .references(() => assessments.id, { onDelete: "cascade" }),
  userName: varchar("user_name", { length: 100 }),
  role: text("role"),
  seniorityLevel: varchar("seniority_level", { length: 50 }),
  quarterlyPriorities: jsonb("quarterly_priorities").$type<string[]>().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    source: taskSourceEnum("source").notNull().default("manual"),
    horizon: taskHorizonEnum("horizon"),
    strategicness: numeric("strategicness", { precision: 4, scale: 3 }),
    relevance: numeric("relevance", { precision: 4, scale: 3 }),
    matrixX: numeric("matrix_x", { precision: 4, scale: 3 }),
    matrixY: numeric("matrix_y", { precision: 4, scale: 3 }),
    userAdjusted: boolean("user_adjusted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("tasks_assessment_id_idx").on(table.assessmentId)],
);

export const matrixAdjustments = pgTable(
  "matrix_adjustments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    matrixXBefore: numeric("matrix_x_before", { precision: 4, scale: 3 }),
    matrixYBefore: numeric("matrix_y_before", { precision: 4, scale: 3 }),
    matrixXAfter: numeric("matrix_x_after", { precision: 4, scale: 3 }).notNull(),
    matrixYAfter: numeric("matrix_y_after", { precision: 4, scale: 3 }).notNull(),
    source: matrixAdjustmentSourceEnum("source").notNull().default("drag"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("matrix_adjustments_assessment_created_idx").on(
      table.assessmentId,
      table.createdAt,
    ),
  ],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    role: chatRoleEnum("role").notNull(),
    content: text("content").notNull(),
    phase: assessmentPhaseEnum("phase").notNull(),
    metadata: jsonb("metadata").$type<{
      promptVersion?: string;
      runId?: string;
    }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chat_messages_assessment_created_idx").on(
      table.assessmentId,
      table.createdAt,
    ),
  ],
);

export const recommendations = pgTable("recommendations", {
  id: uuid("id").primaryKey().defaultRandom(),
  assessmentId: uuid("assessment_id")
    .notNull()
    .references(() => assessments.id, { onDelete: "cascade" }),
  taskId: uuid("task_id")
    .notNull()
    .references(() => tasks.id, { onDelete: "cascade" }),
  type: recommendationTypeEnum("type").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const outcomeLogs = pgTable("outcome_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  recommendationId: uuid("recommendation_id")
    .notNull()
    .references(() => recommendations.id, { onDelete: "cascade" }),
  status: outcomeStatusEnum("status").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const learningHints = pgTable("learning_hints", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  hintText: text("hint_text").notNull(),
  sourceAssessmentId: uuid("source_assessment_id").references(() => assessments.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  assessments: many(assessments),
  learningHints: many(learningHints),
}));

export const assessmentsRelations = relations(assessments, ({ one, many }) => ({
  user: one(users, { fields: [assessments.userId], references: [users.id] }),
  context: one(assessmentContext, {
    fields: [assessments.id],
    references: [assessmentContext.assessmentId],
  }),
  tasks: many(tasks),
  chatMessages: many(chatMessages),
  recommendations: many(recommendations),
  matrixAdjustments: many(matrixAdjustments),
}));

export type User = typeof users.$inferSelect;
export type Assessment = typeof assessments.$inferSelect;
export type Task = typeof tasks.$inferSelect;
