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
//# sourceMappingURL=outcome-log.js.map