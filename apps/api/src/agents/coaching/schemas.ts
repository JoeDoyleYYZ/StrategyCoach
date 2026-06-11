import { z } from "zod";
import {
  TaskHorizonSchema,
  TaskRecordSchema,
  TaskSourceSchema,
  UserNameSchema,
} from "@strategy-coach/shared";
import type { CoachingInterviewPhase } from "./types.js";

export const NameCaptureOutputSchema = z.object({
  userName: UserNameSchema,
  readyToAdvance: z.boolean().optional(),
});

export const RoleCaptureOutputSchema = z.object({
  role: z.string().trim().min(1).optional(),
  seniorityLevel: z.string().trim().min(1).optional(),
  readyToAdvance: z.boolean().default(false),
});

export const PrioritiesCaptureOutputSchema = z.object({
  quarterlyPriorities: z.array(z.string().trim().min(1)).min(0).max(10).default([]),
  readyToAdvance: z.boolean().default(false),
});

export const TaskDraftSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1),
  description: z.string().optional(),
  source: TaskSourceSchema.default("manual"),
});

export const TaskCollectionOutputSchema = z.object({
  tasks: z.array(TaskDraftSchema).default([]),
  readyToAdvance: z.boolean().default(false),
});

export const TaskScoringItemSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1),
  description: z.string().optional(),
  source: TaskSourceSchema.default("manual"),
  horizon: TaskHorizonSchema,
  strategicness: z.number().min(0).max(1),
  relevance: z.number().min(0).max(1),
});

export const TaskScoringOutputSchema = z.object({
  tasks: z.array(TaskScoringItemSchema).default([]),
  readyToAdvance: z.boolean().default(false),
});

export type NameCaptureOutput = z.infer<typeof NameCaptureOutputSchema>;
export type RoleCaptureOutput = z.infer<typeof RoleCaptureOutputSchema>;
export type PrioritiesCaptureOutput = z.infer<typeof PrioritiesCaptureOutputSchema>;
export type TaskCollectionOutput = z.infer<typeof TaskCollectionOutputSchema>;
export type TaskScoringItem = z.infer<typeof TaskScoringItemSchema>;
export type TaskScoringOutput = z.infer<typeof TaskScoringOutputSchema>;

const phaseSchemaMap = {
  NAME_CAPTURE: NameCaptureOutputSchema,
  ROLE_CAPTURE: RoleCaptureOutputSchema,
  PRIORITIES_CAPTURE: PrioritiesCaptureOutputSchema,
  TASK_COLLECTION: TaskCollectionOutputSchema,
  TASK_SCORING: TaskScoringOutputSchema,
} as const;

export function getPhaseOutputSchema(phase: CoachingInterviewPhase) {
  return phaseSchemaMap[phase];
}

export function formatZodErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}
