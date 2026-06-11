import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const PROMPT_VERSION = "0.1.0";

const __dirname = dirname(fileURLToPath(import.meta.url));
const promptsRoot = join(__dirname, "..");

function readPrompt(relativePath: string): string {
  return readFileSync(join(promptsRoot, relativePath), "utf-8");
}

export const coachingSystemPrompt = () => readPrompt("coaching/system.md");
export const coachingNamePhasePrompt = () => readPrompt("coaching/phases/name.md");
export const coachingRolePhasePrompt = () => readPrompt("coaching/phases/role.md");
export const coachingPrioritiesPhasePrompt = () =>
  readPrompt("coaching/phases/priorities.md");
export const coachingTasksPhasePrompt = () => readPrompt("coaching/phases/tasks.md");
export const coachingScoringPhasePrompt = () =>
  readPrompt("coaching/phases/scoring.md");
export const coachingRecommendationsPhasePrompt = () =>
  readPrompt("coaching/phases/recommendations.md");

export const orchestratorPrompt = () => readPrompt("orchestrator/system.md");
export const graphingPrompt = () => readPrompt("graphing/system.md");
export const feedbackPrompt = () => readPrompt("feedback/system.md");
export const aggregatorPrompt = () => readPrompt("aggregator/system.md");
