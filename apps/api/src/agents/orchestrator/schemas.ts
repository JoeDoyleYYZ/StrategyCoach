import { z } from "zod";
import { RecommendationSchema } from "@strategy-coach/shared";

export const MatrixReviewOutputSchema = z.object({
  matrixReviewComplete: z.literal(true),
});

export const RecommendationsOutputSchema = z.object({
  recommendations: z.array(
    RecommendationSchema.omit({ createdAt: true }).extend({
      id: z.string().uuid().optional(),
      assessmentId: z.string().uuid().optional(),
    }),
  ),
});

export const FeedbackLoopOutputSchema = z.object({
  assessmentComplete: z.literal(true),
});

export type MatrixReviewOutput = z.infer<typeof MatrixReviewOutputSchema>;
export type RecommendationsOutput = z.infer<typeof RecommendationsOutputSchema>;
export type FeedbackLoopOutput = z.infer<typeof FeedbackLoopOutputSchema>;
