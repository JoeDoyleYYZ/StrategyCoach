import { z } from "zod";
export const TaskSourceSchema = z.enum([
    "manual",
    "calendar",
    "slack",
    "email",
]);
export const TaskHorizonSchema = z.enum([
    "short",
    "medium",
    "long",
    "very_long",
]);
export const TaskRecordSchema = z.object({
    id: z.string().uuid(),
    title: z.string().min(1),
    description: z.string().optional(),
    source: TaskSourceSchema,
    horizon: TaskHorizonSchema,
    strategicness: z.number().min(0).max(1),
    relevance: z.number().min(0).max(1),
    notes: z.string().optional(),
});
//# sourceMappingURL=task-record.js.map