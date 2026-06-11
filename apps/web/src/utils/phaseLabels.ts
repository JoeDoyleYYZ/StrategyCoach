import type { AssessmentPhase } from "@strategy-coach/shared";

export const PHASE_LABELS: Record<AssessmentPhase, string> = {
  NOT_STARTED: "Getting started",
  NAME_CAPTURE: "Capturing your name",
  ROLE_CAPTURE: "Capturing your role",
  PRIORITIES_CAPTURE: "Capturing priorities",
  TASK_COLLECTION: "Collecting tasks",
  TASK_SCORING: "Scoring tasks",
  MATRIX_REVIEW: "Reviewing matrix",
  RECOMMENDATIONS: "Recommendations",
  FEEDBACK_LOOP: "Feedback",
  COMPLETE: "Complete",
};

export function formatPhase(phase: AssessmentPhase): string {
  return PHASE_LABELS[phase] ?? phase;
}

export function formatStatus(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function currentQuarterLabel(): string {
  const now = new Date();
  const quarter = Math.floor(now.getMonth() / 3) + 1;
  return `${now.getFullYear()}-Q${quarter}`;
}
