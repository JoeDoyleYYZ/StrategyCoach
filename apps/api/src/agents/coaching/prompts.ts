import {
  PROMPT_VERSION,
  coachingNamePhasePrompt,
  coachingPrioritiesPhasePrompt,
  coachingRolePhasePrompt,
  coachingScoringPhasePrompt,
  coachingSystemPrompt,
  coachingTasksPhasePrompt,
} from "@strategy-coach/agent-prompts";
import type { AssessmentContext } from "@strategy-coach/shared";
import type { CoachingInterviewPhase } from "./types.js";

export interface CoachingPromptContext {
  userName?: string;
  role?: string;
  seniorityLevel?: string;
  quarterlyPriorities?: string[];
  learningContextBlock?: string;
}

const PHASE_PROMPT_LOADERS: Record<
  CoachingInterviewPhase,
  () => string
> = {
  NAME_CAPTURE: coachingNamePhasePrompt,
  ROLE_CAPTURE: coachingRolePhasePrompt,
  PRIORITIES_CAPTURE: coachingPrioritiesPhasePrompt,
  TASK_COLLECTION: coachingTasksPhasePrompt,
  TASK_SCORING: coachingScoringPhasePrompt,
};

export function injectPromptTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

export function contextToPromptVars(
  context: AssessmentContext | CoachingPromptContext,
): Record<string, string> {
  const priorities = context.quarterlyPriorities ?? [];
  return {
    PROMPT_VERSION,
    userName: context.userName ?? "",
    role: context.role ?? "",
    seniorityLevel: context.seniorityLevel ?? "",
    quarterlyPriorities: priorities.length > 0 ? priorities.join("; ") : "",
  };
}

export function buildCoachingSystemPrompt(
  context: AssessmentContext | CoachingPromptContext,
): string {
  const base = injectPromptTemplate(coachingSystemPrompt(), contextToPromptVars(context));
  const block =
    "learningContextBlock" in context ? context.learningContextBlock?.trim() : undefined;
  if (block) {
    return `${base}\n\n---\n\n${block}`;
  }
  return base;
}

export function buildCoachingPhasePrompt(
  phase: CoachingInterviewPhase,
  context: AssessmentContext | CoachingPromptContext,
): string {
  const loader = PHASE_PROMPT_LOADERS[phase];
  return injectPromptTemplate(loader(), contextToPromptVars(context));
}

export function buildCoachingRunPrompt(
  phase: CoachingInterviewPhase,
  context: AssessmentContext | CoachingPromptContext,
): string {
  const system = buildCoachingSystemPrompt(context);
  const phasePrompt = buildCoachingPhasePrompt(phase, context);
  return `${system}\n\n---\n\n${phasePrompt}`;
}

export { PROMPT_VERSION };
