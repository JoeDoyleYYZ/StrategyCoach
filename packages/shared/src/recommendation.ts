import { z } from "zod";

export const RecommendationTypeSchema = z.enum([
  "delegate",
  "automate",
  "focus",
  "defer",
]);

export const RecommendationSchema = z.object({
  id: z.string().uuid(),
  assessmentId: z.string().uuid(),
  taskId: z.string().uuid(),
  type: RecommendationTypeSchema,
  body: z.string().min(1),
  createdAt: z.string().datetime().optional(),
});

export type Recommendation = z.infer<typeof RecommendationSchema>;
