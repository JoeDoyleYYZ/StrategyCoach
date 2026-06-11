import { z } from "zod";
import {
  OutcomeStatusSchema,
  RecommendationSchema,
  RecommendationTypeSchema,
} from "@strategy-coach/shared";

export const FeedbackPhaseSchema = z.enum([
  "MATRIX_SATISFACTION",
  "OUTCOME_DISCUSSION",
]);

export type FeedbackPhase = z.infer<typeof FeedbackPhaseSchema>;

export const MatrixSatisfactionOutputSchema = z.object({
  matrixSatisfied: z.boolean(),
  learningHints: z.array(z.string().trim().min(1)).optional(),
  assistantMessage: z.string().trim().min(1),
});

export const OutcomeEntrySchema = z.object({
  recommendationId: z.string().uuid(),
  status: OutcomeStatusSchema,
  notes: z.string().optional(),
});

export const OutcomeDiscussionOutputSchema = z.object({
  outcomes: z.array(OutcomeEntrySchema).optional(),
  learningHints: z.array(z.string().trim().min(1)).optional(),
  outcomesComplete: z.boolean(),
  assistantMessage: z.string().trim().min(1),
});

export const RecommendationDraftSchema = z.object({
  taskId: z.string().uuid(),
  type: RecommendationTypeSchema,
  body: z.string().trim().min(1),
});

/** Coaching RECOMMENDATIONS phase structured output (Integration persists via persistRecommendations). */
export const RecommendationsOutputSchema = z.object({
  recommendations: z.array(RecommendationDraftSchema).min(1),
});

export type MatrixSatisfactionOutput = z.infer<typeof MatrixSatisfactionOutputSchema>;
export type OutcomeEntry = z.infer<typeof OutcomeEntrySchema>;
export type OutcomeDiscussionOutput = z.infer<typeof OutcomeDiscussionOutputSchema>;
export type RecommendationDraft = z.infer<typeof RecommendationDraftSchema>;
export type RecommendationsOutput = z.infer<typeof RecommendationsOutputSchema>;

export type FeedbackStructuredOutput =
  | MatrixSatisfactionOutput
  | OutcomeDiscussionOutput;

export const FeedbackPhaseOutputSchemaMap = {
  MATRIX_SATISFACTION: MatrixSatisfactionOutputSchema,
  OUTCOME_DISCUSSION: OutcomeDiscussionOutputSchema,
} as const;

export function getFeedbackPhaseOutputSchema(phase: FeedbackPhase) {
  return FeedbackPhaseOutputSchemaMap[phase];
}

export function formatZodErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

export { RecommendationSchema };
