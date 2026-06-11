import { z } from "zod";
export const AssessmentPhaseSchema = z.enum([
    "NOT_STARTED",
    "NAME_CAPTURE",
    "ROLE_CAPTURE",
    "PRIORITIES_CAPTURE",
    "TASK_COLLECTION",
    "TASK_SCORING",
    "MATRIX_REVIEW",
    "RECOMMENDATIONS",
    "FEEDBACK_LOOP",
    "COMPLETE",
]);
export const AssessmentStatusSchema = z.enum([
    "NOT_STARTED",
    "IN_PROGRESS",
    "COMPLETE",
]);
//# sourceMappingURL=assessment-phase.js.map