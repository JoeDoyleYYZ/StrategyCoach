import { z } from "zod";
export declare const RecommendationTypeSchema: z.ZodEnum<["delegate", "automate", "focus", "defer"]>;
export declare const RecommendationSchema: z.ZodObject<{
    id: z.ZodString;
    assessmentId: z.ZodString;
    taskId: z.ZodString;
    type: z.ZodEnum<["delegate", "automate", "focus", "defer"]>;
    body: z.ZodString;
    createdAt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "delegate" | "automate" | "focus" | "defer";
    id: string;
    taskId: string;
    assessmentId: string;
    body: string;
    createdAt?: string | undefined;
}, {
    type: "delegate" | "automate" | "focus" | "defer";
    id: string;
    taskId: string;
    assessmentId: string;
    body: string;
    createdAt?: string | undefined;
}>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
//# sourceMappingURL=recommendation.d.ts.map