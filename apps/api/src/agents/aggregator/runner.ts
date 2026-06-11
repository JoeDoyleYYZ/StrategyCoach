import type { CandidateActivity } from "@strategy-coach/shared";
import { normalizeManualTasks, type ManualTaskInput } from "./manual.js";
import {
  buildAggregatorSystemPrompt,
  buildValidationNudge,
  PROMPT_VERSION,
  type AggregatorPromptContext,
} from "./prompt.js";
import { AggregatorOutputSchema, type AggregatorOutput } from "./schemas.js";

export interface AggregatorRunInput {
  manualTasks: ManualTaskInput[];
  context?: AggregatorPromptContext;
}

export interface AggregatorRunResult {
  output: AggregatorOutput;
  candidates: CandidateActivity[];
  systemPrompt: string;
  promptVersion: string;
}

/**
 * MVP aggregator: deterministic normalization + nudge message (no external APIs, no LLM).
 * Integration Wave 3 calls this when manual tasks are added or refreshed.
 */
export function runAggregator(input: AggregatorRunInput): AggregatorRunResult {
  const context = input.context ?? {};
  const candidates = normalizeManualTasks(input.manualTasks);
  const nudgeMessage = buildValidationNudge(candidates, context);
  const output = AggregatorOutputSchema.parse({ candidates, nudgeMessage });

  return {
    output,
    candidates,
    systemPrompt: buildAggregatorSystemPrompt(context),
    promptVersion: PROMPT_VERSION,
  };
}
