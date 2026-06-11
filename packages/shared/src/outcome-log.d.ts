import { z } from "zod";
export declare const OutcomeStatusSchema: z.ZodEnum<["offloaded", "automated", "ignored", "in_progress", "completed"]>;
export declare const OutcomeLogSchema: z.ZodObject<{
    id: z.ZodString;
    recommendationId: z.ZodString;
    status: z.ZodEnum<["offloaded", "automated", "ignored", "in_progress", "completed"]>;
    notes: z.ZodOptional<z.ZodString>;
    createdAt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "offloaded" | "automated" | "ignored" | "in_progress" | "completed";
    id: string;
    recommendationId: string;
    notes?: string | undefined;
    createdAt?: string | undefined;
}, {
    status: "offloaded" | "automated" | "ignored" | "in_progress" | "completed";
    id: string;
    recommendationId: string;
    notes?: string | undefined;
    createdAt?: string | undefined;
}>;
export type OutcomeLog = z.infer<typeof OutcomeLogSchema>;
//# sourceMappingURL=outcome-log.d.ts.map