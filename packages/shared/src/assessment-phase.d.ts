import { z } from "zod";
export declare const AssessmentPhaseSchema: z.ZodEnum<["NOT_STARTED", "NAME_CAPTURE", "ROLE_CAPTURE", "PRIORITIES_CAPTURE", "TASK_COLLECTION", "TASK_SCORING", "MATRIX_REVIEW", "RECOMMENDATIONS", "FEEDBACK_LOOP", "COMPLETE"]>;
export type AssessmentPhase = z.infer<typeof AssessmentPhaseSchema>;
export declare const AssessmentStatusSchema: z.ZodEnum<["NOT_STARTED", "IN_PROGRESS", "COMPLETE"]>;
export type AssessmentStatus = z.infer<typeof AssessmentStatusSchema>;
//# sourceMappingURL=assessment-phase.d.ts.map