import type { CoachingInterviewPhase } from "./types.js";

/** Whether structured JSON output signals the orchestrator may leave this phase. */
export function isReadyToAdvancePhase(
  phase: CoachingInterviewPhase,
  output: unknown,
): boolean {
  if (!output || typeof output !== "object") {
    return false;
  }

  const record = output as Record<string, unknown>;

  switch (phase) {
    case "NAME_CAPTURE":
      // Name capture is usually one turn; default to advancing when userName is present.
      if (record.readyToAdvance === false) {
        return false;
      }
      return typeof record.userName === "string" && record.userName.trim().length > 0;
    case "ROLE_CAPTURE":
    case "PRIORITIES_CAPTURE":
    case "TASK_COLLECTION":
    case "TASK_SCORING":
      return record.readyToAdvance === true;
    default:
      return false;
  }
}
