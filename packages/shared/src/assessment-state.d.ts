import { z } from "zod";
export declare const AssessmentContextSchema: z.ZodObject<{
    userName: z.ZodOptional<z.ZodString>;
    role: z.ZodOptional<z.ZodString>;
    seniorityLevel: z.ZodOptional<z.ZodString>;
    quarterlyPriorities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    userName?: string | undefined;
    role?: string | undefined;
    seniorityLevel?: string | undefined;
    quarterlyPriorities?: string[] | undefined;
}, {
    userName?: string | undefined;
    role?: string | undefined;
    seniorityLevel?: string | undefined;
    quarterlyPriorities?: string[] | undefined;
}>;
export declare const ChatMessageSchema: z.ZodObject<{
    id: z.ZodString;
    role: z.ZodEnum<["user", "assistant", "system"]>;
    content: z.ZodString;
    phase: z.ZodEnum<["NOT_STARTED", "NAME_CAPTURE", "ROLE_CAPTURE", "PRIORITIES_CAPTURE", "TASK_COLLECTION", "TASK_SCORING", "MATRIX_REVIEW", "RECOMMENDATIONS", "FEEDBACK_LOOP", "COMPLETE"]>;
    createdAt: z.ZodOptional<z.ZodString>;
    metadata: z.ZodOptional<z.ZodObject<{
        promptVersion: z.ZodOptional<z.ZodString>;
        runId: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        promptVersion?: string | undefined;
        runId?: string | undefined;
    }, {
        promptVersion?: string | undefined;
        runId?: string | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    id: string;
    role: "user" | "assistant" | "system";
    content: string;
    phase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
    createdAt?: string | undefined;
    metadata?: {
        promptVersion?: string | undefined;
        runId?: string | undefined;
    } | undefined;
}, {
    id: string;
    role: "user" | "assistant" | "system";
    content: string;
    phase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
    createdAt?: string | undefined;
    metadata?: {
        promptVersion?: string | undefined;
        runId?: string | undefined;
    } | undefined;
}>;
export declare const AssessmentStateSchema: z.ZodObject<{
    id: z.ZodString;
    userId: z.ZodString;
    quarterLabel: z.ZodString;
    status: z.ZodEnum<["NOT_STARTED", "IN_PROGRESS", "COMPLETE"]>;
    currentPhase: z.ZodEnum<["NOT_STARTED", "NAME_CAPTURE", "ROLE_CAPTURE", "PRIORITIES_CAPTURE", "TASK_COLLECTION", "TASK_SCORING", "MATRIX_REVIEW", "RECOMMENDATIONS", "FEEDBACK_LOOP", "COMPLETE"]>;
    agentId: z.ZodOptional<z.ZodString>;
    context: z.ZodObject<{
        userName: z.ZodOptional<z.ZodString>;
        role: z.ZodOptional<z.ZodString>;
        seniorityLevel: z.ZodOptional<z.ZodString>;
        quarterlyPriorities: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        userName?: string | undefined;
        role?: string | undefined;
        seniorityLevel?: string | undefined;
        quarterlyPriorities?: string[] | undefined;
    }, {
        userName?: string | undefined;
        role?: string | undefined;
        seniorityLevel?: string | undefined;
        quarterlyPriorities?: string[] | undefined;
    }>;
    tasks: z.ZodArray<z.ZodObject<{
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
    }>, "many">;
    candidateActivities: z.ZodOptional<z.ZodArray<z.ZodObject<{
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
    }>, "many">>;
    matrix: z.ZodOptional<z.ZodObject<{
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
    }>>;
    recommendations: z.ZodOptional<z.ZodArray<z.ZodObject<{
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
    }>, "many">>;
    outcomes: z.ZodOptional<z.ZodArray<z.ZodObject<{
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
    }>, "many">>;
    messages: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        role: z.ZodEnum<["user", "assistant", "system"]>;
        content: z.ZodString;
        phase: z.ZodEnum<["NOT_STARTED", "NAME_CAPTURE", "ROLE_CAPTURE", "PRIORITIES_CAPTURE", "TASK_COLLECTION", "TASK_SCORING", "MATRIX_REVIEW", "RECOMMENDATIONS", "FEEDBACK_LOOP", "COMPLETE"]>;
        createdAt: z.ZodOptional<z.ZodString>;
        metadata: z.ZodOptional<z.ZodObject<{
            promptVersion: z.ZodOptional<z.ZodString>;
            runId: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            promptVersion?: string | undefined;
            runId?: string | undefined;
        }, {
            promptVersion?: string | undefined;
            runId?: string | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        role: "user" | "assistant" | "system";
        content: string;
        phase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
        createdAt?: string | undefined;
        metadata?: {
            promptVersion?: string | undefined;
            runId?: string | undefined;
        } | undefined;
    }, {
        id: string;
        role: "user" | "assistant" | "system";
        content: string;
        phase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
        createdAt?: string | undefined;
        metadata?: {
            promptVersion?: string | undefined;
            runId?: string | undefined;
        } | undefined;
    }>, "many">>;
    createdAt: z.ZodOptional<z.ZodString>;
    updatedAt: z.ZodOptional<z.ZodString>;
    completedAt: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    status: "NOT_STARTED" | "COMPLETE" | "IN_PROGRESS";
    id: string;
    tasks: {
        id: string;
        title: string;
        source: "manual" | "calendar" | "slack" | "email";
        horizon: "short" | "medium" | "long" | "very_long";
        strategicness: number;
        relevance: number;
        description?: string | undefined;
        notes?: string | undefined;
    }[];
    userId: string;
    quarterLabel: string;
    currentPhase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
    context: {
        userName?: string | undefined;
        role?: string | undefined;
        seniorityLevel?: string | undefined;
        quarterlyPriorities?: string[] | undefined;
    };
    createdAt?: string | undefined;
    agentId?: string | undefined;
    candidateActivities?: {
        id: string;
        title: string;
        source: "manual" | "calendar" | "slack" | "email";
        notes?: string | undefined;
    }[] | undefined;
    matrix?: {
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
    } | undefined;
    recommendations?: {
        type: "delegate" | "automate" | "focus" | "defer";
        id: string;
        taskId: string;
        assessmentId: string;
        body: string;
        createdAt?: string | undefined;
    }[] | undefined;
    outcomes?: {
        status: "offloaded" | "automated" | "ignored" | "in_progress" | "completed";
        id: string;
        recommendationId: string;
        notes?: string | undefined;
        createdAt?: string | undefined;
    }[] | undefined;
    messages?: {
        id: string;
        role: "user" | "assistant" | "system";
        content: string;
        phase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
        createdAt?: string | undefined;
        metadata?: {
            promptVersion?: string | undefined;
            runId?: string | undefined;
        } | undefined;
    }[] | undefined;
    updatedAt?: string | undefined;
    completedAt?: string | null | undefined;
}, {
    status: "NOT_STARTED" | "COMPLETE" | "IN_PROGRESS";
    id: string;
    tasks: {
        id: string;
        title: string;
        source: "manual" | "calendar" | "slack" | "email";
        horizon: "short" | "medium" | "long" | "very_long";
        strategicness: number;
        relevance: number;
        description?: string | undefined;
        notes?: string | undefined;
    }[];
    userId: string;
    quarterLabel: string;
    currentPhase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
    context: {
        userName?: string | undefined;
        role?: string | undefined;
        seniorityLevel?: string | undefined;
        quarterlyPriorities?: string[] | undefined;
    };
    createdAt?: string | undefined;
    agentId?: string | undefined;
    candidateActivities?: {
        id: string;
        title: string;
        source: "manual" | "calendar" | "slack" | "email";
        notes?: string | undefined;
    }[] | undefined;
    matrix?: {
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
    } | undefined;
    recommendations?: {
        type: "delegate" | "automate" | "focus" | "defer";
        id: string;
        taskId: string;
        assessmentId: string;
        body: string;
        createdAt?: string | undefined;
    }[] | undefined;
    outcomes?: {
        status: "offloaded" | "automated" | "ignored" | "in_progress" | "completed";
        id: string;
        recommendationId: string;
        notes?: string | undefined;
        createdAt?: string | undefined;
    }[] | undefined;
    messages?: {
        id: string;
        role: "user" | "assistant" | "system";
        content: string;
        phase: "NOT_STARTED" | "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE" | "TASK_COLLECTION" | "TASK_SCORING" | "MATRIX_REVIEW" | "RECOMMENDATIONS" | "FEEDBACK_LOOP" | "COMPLETE";
        createdAt?: string | undefined;
        metadata?: {
            promptVersion?: string | undefined;
            runId?: string | undefined;
        } | undefined;
    }[] | undefined;
    updatedAt?: string | undefined;
    completedAt?: string | null | undefined;
}>;
export type AssessmentState = z.infer<typeof AssessmentStateSchema>;
export type AssessmentContext = z.infer<typeof AssessmentContextSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
//# sourceMappingURL=assessment-state.d.ts.map