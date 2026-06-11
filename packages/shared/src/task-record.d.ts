import { z } from "zod";
export declare const TaskSourceSchema: z.ZodEnum<["manual", "calendar", "slack", "email"]>;
export declare const TaskHorizonSchema: z.ZodEnum<["short", "medium", "long", "very_long"]>;
export declare const TaskRecordSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    source: z.ZodEnum<["manual", "calendar", "slack", "email"]>;
    horizon: z.ZodEnum<["short", "medium", "long", "very_long"]>;
    strategicness: z.ZodNumber;
    relevance: z.ZodNumber;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    source: "manual" | "calendar" | "slack" | "email";
    horizon: "short" | "medium" | "long" | "very_long";
    strategicness: number;
    relevance: number;
    description?: string | undefined;
    notes?: string | undefined;
}, {
    id: string;
    title: string;
    source: "manual" | "calendar" | "slack" | "email";
    horizon: "short" | "medium" | "long" | "very_long";
    strategicness: number;
    relevance: number;
    description?: string | undefined;
    notes?: string | undefined;
}>;
export type TaskRecord = z.infer<typeof TaskRecordSchema>;
//# sourceMappingURL=task-record.d.ts.map