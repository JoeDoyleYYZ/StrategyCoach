import {
  PROMPT_VERSION,
  coachingNamePhasePrompt,
  coachingPrioritiesPhasePrompt,
  coachingRolePhasePrompt,
  coachingScoringPhasePrompt,
  coachingSystemPrompt,
  coachingTasksPhasePrompt,
} from "@strategy-coach/agent-prompts";
import type { AssessmentContext, TaskRecord } from "@strategy-coach/shared";
import type { CoachingInterviewPhase } from "./types.js";

export interface CoachingPromptContext {
  userName?: string;
  role?: string;
  seniorityLevel?: string;
  quarterlyPriorities?: string[];
  learningContextBlock?: string;
  tasks?: TaskRecord[];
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

export function formatTaskInventory(tasks: TaskRecord[]): string {
  if (tasks.length === 0) {
    return "No tasks captured yet.";
  }
  return tasks
    .map((task, index) => {
      const horizon = task.horizon ? ` [${task.horizon.replace(/_/g, " ")}]` : "";
      const detail = task.description ? ` — ${task.description}` : "";
      const scores =
        task.strategicness !== undefined && task.relevance !== undefined
          ? ` (strategicness: ${task.strategicness}, relevance: ${task.relevance})`
          : "";
      return `${index + 1}. id=${task.id} | ${task.title}${horizon}${scores}${detail}`;
    })
    .join("\n");
}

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
  const tasks = "tasks" in context ? (context.tasks ?? []) : [];
  return {
    PROMPT_VERSION,
    userName: context.userName ?? "",
    role: context.role ?? "",
    seniorityLevel: context.seniorityLevel ?? "",
    quarterlyPriorities: priorities.length > 0 ? priorities.join("; ") : "",
    taskInventory: formatTaskInventory(tasks),
    taskCount: String(tasks.length),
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
  const blocks = [system, phasePrompt];

  if (phase === "TASK_COLLECTION" || phase === "TASK_SCORING") {
    blocks.push(
      `## Current task inventory (${contextToPromptVars(context).taskCount} items)\n\n${contextToPromptVars(context).taskInventory}`,
    );
  }

  return blocks.join("\n\n---\n\n");
}

export { PROMPT_VERSION };
