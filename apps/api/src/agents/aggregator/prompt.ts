import { aggregatorPrompt, PROMPT_VERSION } from "@strategy-coach/agent-prompts";
import type { CandidateActivity } from "@strategy-coach/shared";

export interface AggregatorPromptContext {
  userName?: string;
}

function injectPromptTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

export function contextToPromptVars(
  context: AggregatorPromptContext,
): Record<string, string> {
  return {
    PROMPT_VERSION,
    userName: context.userName ?? "",
  };
}

export function buildAggregatorSystemPrompt(
  context: AggregatorPromptContext = {},
): string {
  return injectPromptTemplate(aggregatorPrompt(), contextToPromptVars(context));
}

function formatTaskList(titles: string[]): string {
  if (titles.length === 0) {
    return "";
  }
  if (titles.length === 1) {
    return titles[0]!;
  }
  if (titles.length === 2) {
    return `${titles[0]} and ${titles[1]}`;
  }
  const head = titles.slice(0, -1).join(", ");
  const tail = titles[titles.length - 1];
  return `${head}, and ${tail}`;
}

/**
 * Nudge-style validation prompt for Coaching hand-off.
 * Example: "Alex, you listed: Weekly standup and Code review — still accurate? Anything missing?"
 */
export function buildValidationNudge(
  candidates: CandidateActivity[],
  context: AggregatorPromptContext = {},
): string {
  if (candidates.length === 0) {
    return "I don't see any tasks listed yet — what are you working on this quarter?";
  }

  const listed = formatTaskList(candidates.map((c) => c.title));
  const prefix = context.userName?.trim()
    ? `${context.userName.trim()}, you listed: `
    : "You listed: ";

  return `${prefix}${listed} — still accurate? Anything missing?`;
}

export { PROMPT_VERSION };
