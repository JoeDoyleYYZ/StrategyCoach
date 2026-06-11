import { z } from "zod";
export declare const MatrixTaskPointSchema: z.ZodObject<{
    taskId: z.ZodString;
    x: z.ZodNumber;
    y: z.ZodNumber;
    horizon: z.ZodEnum<["short", "medium", "long", "very_long"]>;
    label: z.ZodString;
}, "strip", z.ZodTypeAny, {
    horizon: "short" | "medium" | "long" | "very_long";
    taskId: string;
    x: number;
    y: number;
    label: string;
}, {
    horizon: "short" | "medium" | "long" | "very_long";
    taskId: string;
    x: number;
    y: number;
    label: string;
}>;
export declare const MatrixPayloadSchema: z.ZodObject<{
    tasks: z.ZodArray<z.ZodObject<{
        taskId: z.ZodString;
        x: z.ZodNumber;
        y: z.ZodNumber;
        horizon: z.ZodEnum<["short", "medium", "long", "very_long"]>;
        label: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        horizon: "short" | "medium" | "long" | "very_long";
        taskId: string;
        x: number;
        y: number;
        label: string;
    }, {
        horizon: "short" | "medium" | "long" | "very_long";
        taskId: string;
        x: number;
        y: number;
        label: string;
    }>, "many">;
    axisLabels: z.ZodObject<{
        x: z.ZodString;
        y: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        x: string;
        y: string;
    }, {
        x: string;
        y: string;
    }>;
    legend: z.ZodRecord<z.ZodEnum<["short", "medium", "long", "very_long"]>, z.ZodObject<{
        color: z.ZodString;
        label: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        label: string;
        color: string;
    }, {
        label: string;
        color: string;
    }>>;
}, "strip", z.ZodTypeAny, {
    tasks: {
        horizon: "short" | "medium" | "long" | "very_long";
        taskId: string;
        x: number;
        y: number;
        label: string;
    }[];
    axisLabels: {
        x: string;
        y: string;
    };
    legend: Partial<Record<"short" | "medium" | "long" | "very_long", {
        label: string;
        color: string;
    }>>;
}, {
    tasks: {
        horizon: "short" | "medium" | "long" | "very_long";
        taskId: string;
        x: number;
        y: number;
        label: string;
    }[];
    axisLabels: {
        x: string;
        y: string;
    };
    legend: Partial<Record<"short" | "medium" | "long" | "very_long", {
        label: string;
        color: string;
    }>>;
}>;
export type MatrixPayload = z.infer<typeof MatrixPayloadSchema>;
//# sourceMappingURL=matrix-payload.d.ts.map