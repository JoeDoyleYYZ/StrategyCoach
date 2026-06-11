import { graphingPrompt, PROMPT_VERSION } from "@strategy-coach/agent-prompts";
import type { TaskRecord } from "@strategy-coach/shared";
import { injectPromptTemplate } from "../coaching/prompts.js";

export interface GraphingPromptContext {
  userName?: string;
}

export function contextToPromptVars(
  context: GraphingPromptContext,
): Record<string, string> {
  return {
    PROMPT_VERSION,
    userName: context.userName ?? "there",
  };
}

export function buildGraphingSystemPrompt(context: GraphingPromptContext): string {
  return injectPromptTemplate(graphingPrompt(), contextToPromptVars(context));
}

export function buildGraphingUserMessage(tasks: TaskRecord[]): string {
  return [
    "Validate and adjust these scored tasks for matrix plotting.",
    "Return the JSON object with validated tasks only.",
    JSON.stringify({ tasks }, null, 2),
  ].join("\n\n");
}

export function buildGraphingRunPrompt(
  context: GraphingPromptContext,
  tasks: TaskRecord[],
): { systemPrompt: string; userMessage: string } {
  return {
    systemPrompt: buildGraphingSystemPrompt(context),
    userMessage: buildGraphingUserMessage(tasks),
  };
}

export { PROMPT_VERSION };
