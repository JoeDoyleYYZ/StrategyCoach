import { z } from "zod";
import { AssessmentPhaseSchema, AssessmentStatusSchema } from "./assessment-phase.js";
import { CandidateActivitySchema } from "./candidate-activity.js";
import { MatrixPayloadSchema } from "./matrix-payload.js";
import { OutcomeLogSchema } from "./outcome-log.js";
import { RecommendationSchema } from "./recommendation.js";
import { TaskRecordSchema } from "./task-record.js";
import { UserNameSchema } from "./user-name.js";

export const AssessmentContextSchema = z.object({
  userName: UserNameSchema.optional(),
  role: z.string().optional(),
  seniorityLevel: z.string().optional(),
  quarterlyPriorities: z.array(z.string()).optional(),
});

export const ChatMessageSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  phase: AssessmentPhaseSchema,
  createdAt: z.string().datetime().optional(),
  metadata: z
    .object({
      promptVersion: z.string().optional(),
      runId: z.string().optional(),
    })
    .optional(),
});

export const AssessmentStateSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  quarterLabel: z.string(),
  status: AssessmentStatusSchema,
  currentPhase: AssessmentPhaseSchema,
  agentId: z.string().optional(),
  context: AssessmentContextSchema,
  tasks: z.array(TaskRecordSchema),
  candidateActivities: z.array(CandidateActivitySchema).optional(),
  matrix: MatrixPayloadSchema.optional(),
  recommendations: z.array(RecommendationSchema).optional(),
  outcomes: z.array(OutcomeLogSchema).optional(),
  messages: z.array(ChatMessageSchema).optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().nullable().optional(),
});

export type AssessmentState = z.infer<typeof AssessmentStateSchema>;
export type AssessmentContext = z.infer<typeof AssessmentContextSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
