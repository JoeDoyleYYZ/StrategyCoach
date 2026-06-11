import type { Agent } from "@cursor/sdk";
import type {
  AssessmentPhase,
  AssessmentContext,
  CandidateActivity,
  TaskRecord,
} from "@strategy-coach/shared";
import type { Repositories } from "../../repositories/index.js";

export type CoachingInterviewPhase =
  | "NAME_CAPTURE"
  | "ROLE_CAPTURE"
  | "PRIORITIES_CAPTURE"
  | "TASK_COLLECTION"
  | "TASK_SCORING";

export const COACHING_INTERVIEW_PHASES: CoachingInterviewPhase[] = [
  "NAME_CAPTURE",
  "ROLE_CAPTURE",
  "PRIORITIES_CAPTURE",
  "TASK_COLLECTION",
  "TASK_SCORING",
];

export function isCoachingInterviewPhase(
  phase: AssessmentPhase,
): phase is CoachingInterviewPhase {
  return (COACHING_INTERVIEW_PHASES as AssessmentPhase[]).includes(phase);
}

export interface CoachingTurnInput {
  assessmentId: string;
  userId: string;
  phase: CoachingInterviewPhase;
  userMessage: string;
  context: AssessmentContext;
  tasks: TaskRecord[];
  candidateActivities?: CandidateActivity[];
  agentId?: string;
  /** Prior-quarter hints block from learning-context (Integration injects). */
  learningContextBlock?: string;
  /** System-triggered first message for a phase; user message is not saved to chat. */
  openingTurn?: boolean;
}

export interface CoachingTurnResult {
  assistantText: string;
  runId?: string;
  agentId?: string;
  phaseComplete: boolean;
  structuredOutput?: unknown;
  promptVersion: string;
  repaired: boolean;
}

export type CoachingStreamEvent =
  | { type: "token"; text: string }
  | { type: "assistant_done"; text: string }
  | { type: "structured"; data: unknown; repaired: boolean }
  | { type: "phase_complete"; phase: CoachingInterviewPhase }
  | { type: "error"; message: string };

export interface LlmSendInput {
  systemPrompt: string;
  userMessage: string;
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface LlmSendResult {
  text: string;
  runId?: string;
  agentId?: string;
}

export interface LlmClient {
  send(input: LlmSendInput): Promise<LlmSendResult>;
  stream?(input: LlmSendInput): AsyncGenerator<
    { type: "token"; text: string } | { type: "done"; result: LlmSendResult }
  >;
}

export interface CoachingRunnerDeps {
  repos: Repositories;
  apiKey: string;
  llmClient?: LlmClient;
  onToken?: (token: string) => void;
}

export type CursorAgentHandle = Awaited<ReturnType<typeof Agent.create>>;
