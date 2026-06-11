import { z } from "zod";
import {
  TaskRecordSchema,
  TaskSourceSchema,
  UserNameSchema,
} from "@strategy-coach/shared";
import type { CoachingInterviewPhase } from "./types.js";

export const NameCaptureOutputSchema = z.object({
  userName: UserNameSchema,
});

export const RoleCaptureOutputSchema = z.object({
  role: z.string().trim().min(1),
  seniorityLevel: z.string().trim().min(1),
});

export const PrioritiesCaptureOutputSchema = z.object({
  quarterlyPriorities: z.array(z.string().trim().min(1)).min(1).max(10),
});

export const TaskDraftSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1),
  description: z.string().optional(),
  source: TaskSourceSchema.default("manual"),
});

export const TaskCollectionOutputSchema = z.object({
  tasks: z.array(TaskDraftSchema).min(1),
});

export const TaskScoringOutputSchema = z.object({
  tasks: z.array(TaskRecordSchema).min(1),
});

export type NameCaptureOutput = z.infer<typeof NameCaptureOutputSchema>;
export type RoleCaptureOutput = z.infer<typeof RoleCaptureOutputSchema>;
export type PrioritiesCaptureOutput = z.infer<typeof PrioritiesCaptureOutputSchema>;
export type TaskCollectionOutput = z.infer<typeof TaskCollectionOutputSchema>;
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
