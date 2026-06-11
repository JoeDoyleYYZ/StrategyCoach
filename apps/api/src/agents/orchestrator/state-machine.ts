import type { AssessmentContext, AssessmentPhase, TaskRecord } from "@strategy-coach/shared";
import { isCoachingInterviewPhase, type CoachingInterviewPhase } from "../coaching/types.js";

/** Ordered assessment phases (§4.1). */
export const PHASE_ORDER: readonly AssessmentPhase[] = [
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
] as const;

export const COACHING_PHASES = new Set<AssessmentPhase>([
  "NAME_CAPTURE",
  "ROLE_CAPTURE",
  "PRIORITIES_CAPTURE",
  "TASK_COLLECTION",
  "TASK_SCORING",
  "MATRIX_REVIEW",
  "RECOMMENDATIONS",
]);

export function getNextPhase(phase: AssessmentPhase): AssessmentPhase | null {
  const index = PHASE_ORDER.indexOf(phase);
  if (index < 0 || index >= PHASE_ORDER.length - 1) {
    return null;
  }
  return PHASE_ORDER[index + 1] ?? null;
}

export function isTerminalPhase(phase: AssessmentPhase): boolean {
  return phase === "COMPLETE";
}

export function isActivePhase(phase: AssessmentPhase): boolean {
  return phase !== "NOT_STARTED" && phase !== "COMPLETE";
}

export interface PhaseAdvanceValidation {
  ok: boolean;
  reason?: string;
}

/** Validates prerequisites before leaving the current phase. */
export function validatePhaseComplete(
  phase: AssessmentPhase,
  context: AssessmentContext,
  tasks: TaskRecord[],
): PhaseAdvanceValidation {
  switch (phase) {
    case "NOT_STARTED":
      return { ok: true };
    case "NAME_CAPTURE":
      return context.userName
        ? { ok: true }
        : { ok: false, reason: "userName must be captured before advancing" };
    case "ROLE_CAPTURE":
      return context.role && context.seniorityLevel
        ? { ok: true }
        : { ok: false, reason: "role and seniorityLevel required" };
    case "PRIORITIES_CAPTURE":
      return context.quarterlyPriorities && context.quarterlyPriorities.length > 0
        ? { ok: true }
        : { ok: false, reason: "quarterlyPriorities required" };
    case "TASK_COLLECTION":
      return tasks.length > 0
        ? { ok: true }
        : { ok: false, reason: "at least one task required" };
    case "TASK_SCORING":
      return tasks.every(
        (task) =>
          task.horizon &&
          task.strategicness !== undefined &&
          task.relevance !== undefined,
      )
        ? { ok: true }
        : { ok: false, reason: "all tasks must be scored" };
    case "MATRIX_REVIEW":
    case "RECOMMENDATIONS":
    case "FEEDBACK_LOOP":
      return { ok: true };
    case "COMPLETE":
      return { ok: false, reason: "assessment already complete" };
    default:
      return { ok: false, reason: `unknown phase: ${phase}` };
  }
}

export function canTransition(
  from: AssessmentPhase,
  to: AssessmentPhase,
): boolean {
  if (from === to) {
    return true;
  }
  if (isTerminalPhase(from)) {
    return false;
  }
  const fromIndex = PHASE_ORDER.indexOf(from);
  const toIndex = PHASE_ORDER.indexOf(to);
  if (fromIndex < 0 || toIndex < 0) {
    return false;
  }
  // Allow advancing one step forward or jumping NOT_STARTED → NAME_CAPTURE.
  if (from === "NOT_STARTED" && to === "NAME_CAPTURE") {
    return true;
  }
  return toIndex === fromIndex + 1;
}

export function resolveCoachingPhase(phase: AssessmentPhase): CoachingInterviewPhase | null {
  if (isCoachingInterviewPhase(phase)) {
    return phase;
  }
  return null;
}

export function requiresGraphingHandoff(phase: AssessmentPhase): boolean {
  return phase === "TASK_SCORING";
}

export function isPostGraphingCoachingPhase(phase: AssessmentPhase): boolean {
  return phase === "MATRIX_REVIEW" || phase === "RECOMMENDATIONS";
}

/** Detect user confirmation for matrix review / feedback loop gates. */
export function isUserConfirmation(message: string): boolean {
  const normalized = message.trim().toLowerCase();
  const patterns = [
    /^yes\b/,
    /^yep\b/,
    /^yeah\b/,
    /^confirm(ed)?\b/,
    /^looks good\b/,
    /^that'?s (right|correct|good)\b/,
    /^i'?m (done|finished|happy|satisfied)\b/,
    /^complete\b/,
    /^ready to (move on|continue|proceed)\b/,
  ];
  return patterns.some((pattern) => pattern.test(normalized));
}
