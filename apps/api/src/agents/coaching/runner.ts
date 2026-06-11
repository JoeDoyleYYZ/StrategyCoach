import type { AssessmentContext, TaskRecord } from "@strategy-coach/shared";
import { UserNameSchema } from "@strategy-coach/shared";
import type { z } from "zod";
import { extractJsonCandidate } from "./extract-json.js";
import { splitAssistantResponse } from "./response-format.js";
import { applyPhaseStructuredOutput } from "./handlers.js";
import { createLlmClient } from "./llm-client.js";
import {
  PROMPT_VERSION,
  buildCoachingPhasePrompt,
  buildCoachingRunPrompt,
} from "./prompts.js";
import { getPhaseOutputSchema } from "./schemas.js";
import { isReadyToAdvancePhase } from "./phase-advance.js";
import type {
  CoachingRunnerDeps,
  CoachingStreamEvent,
  CoachingTurnInput,
  CoachingTurnResult,
  LlmClient,
} from "./types.js";
import { buildRepairPrompt, parseWithRepair } from "./validation.js";

export class CoachingRunner {
  private readonly llmClient: LlmClient;
  private readonly onToken?: (token: string) => void;
  private lastRunMeta: { runId?: string; agentId?: string } = {};

  constructor(private readonly deps: CoachingRunnerDeps) {
    this.llmClient =
      deps.llmClient ??
      createLlmClient({
        apiKey: deps.apiKey,
        cwd: process.cwd(),
      });
    this.onToken = deps.onToken;
  }

  async runTurn(input: CoachingTurnInput): Promise<CoachingTurnResult> {
    if (!input.openingTurn) {
      await this.deps.repos.chatMessages.append({
        assessmentId: input.assessmentId,
        role: "user",
        content: input.userMessage,
        phase: input.phase,
      });
    }

    let assistantText = "";
    let structuredOutput: unknown;
    let repaired = false;
    let phaseComplete = false;

    for await (const event of this.streamTurn(input)) {
      switch (event.type) {
        case "token":
          /* Tokens are buffered in streamTurn; display text is sent once on assistant_done. */
          break;
        case "assistant_done":
          assistantText = event.text;
          this.onToken?.(event.text);
          break;
        case "structured":
          structuredOutput = event.data;
          repaired = event.repaired;
          break;
        case "phase_complete":
          phaseComplete = true;
          break;
        case "error":
          throw new Error(event.message);
        default:
          break;
      }
    }

    const { runId, agentId } = this.lastRunMeta;

    await this.deps.repos.chatMessages.append({
      assessmentId: input.assessmentId,
      role: "assistant",
      content: assistantText,
      phase: input.phase,
      metadata: {
        promptVersion: PROMPT_VERSION,
        runId,
      },
    });

    if (structuredOutput !== undefined) {
      await applyPhaseStructuredOutput(input.phase, structuredOutput, {
        repos: this.deps.repos,
        assessmentId: input.assessmentId,
        userId: input.userId,
        context: input.context,
        tasks: input.tasks,
      });
    }

    return {
      assistantText,
      runId,
      agentId: agentId ?? input.agentId,
      phaseComplete,
      structuredOutput,
      promptVersion: PROMPT_VERSION,
      repaired,
    };
  }

  async *streamTurn(
    input: CoachingTurnInput,
  ): AsyncGenerator<CoachingStreamEvent> {
    const promptContext = {
      ...input.context,
      tasks: input.tasks,
      learningContextBlock: input.learningContextBlock,
    };
    const systemPrompt = buildCoachingRunPrompt(input.phase, promptContext);
    const phaseInstructions = buildCoachingPhasePrompt(input.phase, promptContext);
    const schema = getPhaseOutputSchema(input.phase);

    const priorMessages = await this.deps.repos.chatMessages.listByAssessment(
      input.assessmentId,
    );
    const conversationHistory = priorMessages
      .filter((message) => message.role === "user" || message.role === "assistant")
      .slice(-24)
      .map((message) => ({
        role: message.role as "user" | "assistant",
        content: message.content,
      }));

    let rawAssistantText = "";

    try {
      if (this.llmClient.stream) {
        for await (const event of this.llmClient.stream({
          systemPrompt,
          userMessage: input.userMessage,
          conversationHistory,
        })) {
          if (event.type === "token") {
            rawAssistantText += event.text;
          } else {
            rawAssistantText = event.result.text || rawAssistantText;
            this.lastRunMeta = {
              runId: event.result.runId,
              agentId: event.result.agentId ?? input.agentId,
            };
          }
        }
      } else {
        const result = await this.llmClient.send({
          systemPrompt,
          userMessage: input.userMessage,
          conversationHistory,
        });
        rawAssistantText = result.text;
        this.lastRunMeta = {
          runId: result.runId,
          agentId: result.agentId ?? input.agentId,
        };
      }

      const { displayText, jsonCandidate } = splitAssistantResponse(rawAssistantText);
      const assistantText =
        displayText ||
        buildFallbackDisplayText(input.phase, input.userMessage, jsonCandidate);

      yield { type: "assistant_done", text: assistantText };

      if (!jsonCandidate && input.phase === "NAME_CAPTURE") {
        const directName = UserNameSchema.safeParse(input.userMessage.trim());
        if (directName.success) {
          yield {
            type: "structured",
            data: { userName: directName.data },
            repaired: false,
          };
          yield { type: "phase_complete", phase: input.phase };
          return;
        }
      }

      if (!jsonCandidate) {
        return;
      }

      let parsed: { data: unknown; repaired: boolean };
      try {
        parsed = await parseWithRepair(
          rawAssistantText,
          schema as z.ZodTypeAny,
          async (request) => {
            const repairPrompt = buildRepairPrompt(request);
            if (this.llmClient.stream) {
              return collectStreamText(this.llmClient, {
                systemPrompt: phaseInstructions,
                userMessage: repairPrompt,
              });
            }
            return (
              await this.llmClient.send({
                systemPrompt: phaseInstructions,
                userMessage: repairPrompt,
              })
            ).text;
          },
          phaseInstructions,
        );
      } catch (error) {
        if (input.openingTurn) {
          return;
        }
        throw error;
      }

      yield {
        type: "structured",
        data: parsed.data,
        repaired: parsed.repaired,
      };

      if (isReadyToAdvancePhase(input.phase, parsed.data)) {
        yield { type: "phase_complete", phase: input.phase };
      }
    } catch (error) {
      const fallback =
        displayTextFromError(input.phase) ??
        "I hit a snag processing that — could you rephrase or try again? Your progress is saved.";
      yield { type: "assistant_done", text: fallback };
    }
  }
}

function displayTextFromError(phase: CoachingTurnInput["phase"]): string | null {
  if (phase === "TASK_COLLECTION") {
    return "Let's keep building your task list — what else are you working on this quarter? You can also add items in the panel on the right.";
  }
  return null;
}

async function collectStreamText(
  client: LlmClient,
  input: { systemPrompt: string; userMessage: string },
): Promise<string> {
  if (!client.stream) {
    return (await client.send(input)).text;
  }

  let text = "";
  for await (const event of client.stream(input)) {
    if (event.type === "token") {
      text += event.text;
    } else {
      text = event.result.text || text;
    }
  }
  return text;
}

export function createCoachingRunner(deps: CoachingRunnerDeps): CoachingRunner {
  return new CoachingRunner(deps);
}

export function buildCoachingContext(context: AssessmentContext): AssessmentContext {
  return {
    userName: context.userName,
    role: context.role,
    seniorityLevel: context.seniorityLevel,
    quarterlyPriorities: context.quarterlyPriorities,
  };
}

function buildFallbackDisplayText(
  phase: CoachingTurnInput["phase"],
  userMessage: string,
  jsonCandidate: string | null,
): string {
  if (phase === "NAME_CAPTURE") {
    const name = UserNameSchema.safeParse(userMessage.trim());
    if (name.success) {
      return `Great to meet you, ${name.data}! I'll use ${name.data} throughout our conversation.`;
    }
  }
  if (!jsonCandidate) {
    return "Thanks — let's continue.";
  }
  return "";
}
