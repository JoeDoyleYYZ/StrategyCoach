import type { z } from "zod";
import type { MatrixPayload, Recommendation } from "@strategy-coach/shared";
import { extractJsonCandidate } from "../coaching/extract-json.js";
import { createLlmClient } from "../coaching/llm-client.js";
import type { LlmClient } from "../coaching/types.js";
import { buildRepairPrompt, parseWithRepair } from "../coaching/validation.js";
import {
  PROMPT_VERSION,
  buildFeedbackPhasePrompt,
  buildFeedbackRunPrompt,
} from "./prompt.js";
import {
  type FeedbackPhase,
  type FeedbackStructuredOutput,
  getFeedbackPhaseOutputSchema,
} from "./schemas.js";

export interface FeedbackRunInput {
  phase: FeedbackPhase;
  userName?: string;
  userMessage: string;
  assessmentId?: string;
  agentId?: string;
  matrix?: MatrixPayload;
  recommendations?: Recommendation[];
  existingOutcomeRecommendationIds?: string[];
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface FeedbackRunResult {
  assistantText: string;
  structuredOutput: FeedbackStructuredOutput;
  phase: FeedbackPhase;
  runId?: string;
  agentId?: string;
  promptVersion: string;
  repaired: boolean;
}

export interface FeedbackRunnerDeps {
  apiKey: string;
  llmClient?: LlmClient;
  onToken?: (token: string) => void;
}

export class FeedbackRunner {
  private readonly llmClient: LlmClient;
  private readonly onToken?: (token: string) => void;

  constructor(deps: FeedbackRunnerDeps) {
    this.llmClient =
      deps.llmClient ??
      createLlmClient({
        apiKey: deps.apiKey,
        cwd: process.cwd(),
      });
    this.onToken = deps.onToken;
  }

  async run(input: FeedbackRunInput): Promise<FeedbackRunResult> {
    const { systemPrompt, userMessage } = buildFeedbackRunPrompt(
      input.phase,
      { userName: input.userName },
      input.userMessage,
      {
        matrix: input.matrix,
        recommendations: input.recommendations,
        existingOutcomeRecommendationIds: input.existingOutcomeRecommendationIds,
      },
    );

    let assistantText = "";
    let runId: string | undefined;
    let agentId: string | undefined = input.agentId;

    if (this.llmClient.stream) {
      for await (const event of this.llmClient.stream({
        systemPrompt,
        userMessage,
        conversationHistory: input.conversationHistory,
      })) {
        if (event.type === "token") {
          assistantText += event.text;
          this.onToken?.(event.text);
        } else {
          assistantText = event.result.text || assistantText;
          runId = event.result.runId;
          agentId = event.result.agentId ?? agentId;
        }
      }
    } else {
      const llmResult = await this.llmClient.send({
        systemPrompt,
        userMessage,
        conversationHistory: input.conversationHistory,
      });
      assistantText = llmResult.text;
      runId = llmResult.runId;
      agentId = llmResult.agentId ?? agentId;
      this.onToken?.(assistantText);
    }
    const phaseInstructions = buildFeedbackPhasePrompt(input.phase, {
      userName: input.userName,
    });
    const schema = getFeedbackPhaseOutputSchema(input.phase);

    const jsonCandidate = extractJsonCandidate(assistantText);
    if (!jsonCandidate) {
      throw new Error("Feedback agent did not return structured JSON");
    }

    const parsed = await parseWithRepair(
      assistantText,
      schema as z.ZodSchema<FeedbackStructuredOutput>,
      async (request) => {
        const repairPrompt = buildRepairPrompt(request);
        return (
          await this.llmClient.send({
            systemPrompt: phaseInstructions,
            userMessage: repairPrompt,
          })
        ).text;
      },
      phaseInstructions,
    );

    const structured = parsed.data as FeedbackStructuredOutput;
    const displayText =
      "assistantMessage" in structured && structured.assistantMessage
        ? structured.assistantMessage
        : assistantText;

    return {
      assistantText: displayText,
      structuredOutput: structured,
      phase: input.phase,
      runId,
      agentId,
      promptVersion: PROMPT_VERSION,
      repaired: parsed.repaired,
    };
  }
}

export function createFeedbackRunner(deps: FeedbackRunnerDeps): FeedbackRunner {
  return new FeedbackRunner(deps);
}
