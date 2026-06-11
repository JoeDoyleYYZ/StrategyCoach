import { z } from "zod";

export const OutcomeStatusSchema = z.enum([
  "offloaded",
  "automated",
  "ignored",
  "in_progress",
  "completed",
]);

export const OutcomeLogSchema = z.object({
  id: z.string().uuid(),
  recommendationId: z.string().uuid(),
  status: OutcomeStatusSchema,
  notes: z.string().optional(),
  createdAt: z.string().datetime().optional(),
});

export type OutcomeLog = z.infer<typeof OutcomeLogSchema>;
