import {
  PROMPT_VERSION,
  coachingRecommendationsPhasePrompt,
  coachingSystemPrompt,
  orchestratorPrompt,
} from "@strategy-coach/agent-prompts";
import type { AssessmentContext, AssessmentPhase } from "@strategy-coach/shared";
import { injectPromptTemplate } from "../coaching/prompts.js";

export { PROMPT_VERSION };

export interface OrchestratorPromptContext extends AssessmentContext {
  currentPhase?: AssessmentPhase;
}

export function contextToPromptVars(
  context: OrchestratorPromptContext,
): Record<string, string> {
  const priorities = context.quarterlyPriorities ?? [];
  return {
    PROMPT_VERSION,
    userName: context.userName ?? "",
    role: context.role ?? "",
    seniorityLevel: context.seniorityLevel ?? "",
    quarterlyPriorities: priorities.length > 0 ? priorities.join("; ") : "",
    currentPhase: context.currentPhase ?? "",
  };
}

export function buildOrchestratorSystemPrompt(
  context: OrchestratorPromptContext,
): string {
  return injectPromptTemplate(orchestratorPrompt(), contextToPromptVars(context));
}

export function buildPhaseChatPrompt(
  phase: AssessmentPhase,
  context: OrchestratorPromptContext,
): string {
  const vars = contextToPromptVars({ ...context, currentPhase: phase });

  switch (phase) {
    case "RECOMMENDATIONS":
      return injectPromptTemplate(coachingRecommendationsPhasePrompt(), vars);
    default:
      return buildOrchestratorSystemPrompt(context);
  }
}

export function buildPostInterviewRunPrompt(
  phase: AssessmentPhase,
  context: OrchestratorPromptContext,
): string {
  const system = injectPromptTemplate(coachingSystemPrompt(), contextToPromptVars(context));
  const phasePrompt = buildPhaseChatPrompt(phase, context);
  return `${system}\n\n---\n\n${phasePrompt}`;
}
