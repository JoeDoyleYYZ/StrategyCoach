import { z } from "zod";
export declare const CandidateActivitySchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
    source: z.ZodEnum<["manual", "calendar", "slack", "email"]>;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    source: "manual" | "calendar" | "slack" | "email";
    notes?: string | undefined;
}, {
    id: string;
    title: string;
    source: "manual" | "calendar" | "slack" | "email";
    notes?: string | undefined;
}>;
export type CandidateActivity = z.infer<typeof CandidateActivitySchema>;
//# sourceMappingURL=candidate-activity.d.ts.map