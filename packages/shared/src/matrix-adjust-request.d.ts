import { z } from "zod";
export declare const MatrixAdjustRequestSchema: z.ZodObject<{
    taskId: z.ZodString;
    x: z.ZodNumber;
    y: z.ZodNumber;
    source: z.ZodDefault<z.ZodEnum<["drag", "chat", "agent"]>>;
}, "strip", z.ZodTypeAny, {
    source: "drag" | "chat" | "agent";
    taskId: string;
    x: number;
    y: number;
}, {
    taskId: string;
    x: number;
    y: number;
    source?: "drag" | "chat" | "agent" | undefined;
}>;
export type MatrixAdjustRequest = z.infer<typeof MatrixAdjustRequestSchema>;
//# sourceMappingURL=matrix-adjust-request.d.ts.map