import type { AssessmentContext } from "@strategy-coach/shared";
import type { z } from "zod";
import { extractJsonCandidate } from "./extract-json.js";
import { applyPhaseStructuredOutput } from "./handlers.js";
import { createLlmClient } from "./llm-client.js";
import {
  PROMPT_VERSION,
  buildCoachingPhasePrompt,
  buildCoachingRunPrompt,
} from "./prompts.js";
import { getPhaseOutputSchema } from "./schemas.js";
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
    await this.deps.repos.chatMessages.append({
      assessmentId: input.assessmentId,
      role: "user",
      content: input.userMessage,
      phase: input.phase,
    });

    let assistantText = "";
    let structuredOutput: unknown;
    let repaired = false;
    let phaseComplete = false;

    for await (const event of this.streamTurn(input)) {
      switch (event.type) {
        case "token":
          this.onToken?.(event.text);
          assistantText += event.text;
          break;
        case "assistant_done":
          assistantText = event.text;
          break;
        case "structured":
          structuredOutput = event.data;
          repaired = event.repaired;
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

    if (phaseComplete && structuredOutput !== undefined) {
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
      learningContextBlock: input.learningContextBlock,
    };
    const systemPrompt = buildCoachingRunPrompt(input.phase, promptContext);
    const phaseInstructions = buildCoachingPhasePrompt(input.phase, promptContext);
    const schema = getPhaseOutputSchema(input.phase);

    let assistantText = "";

    try {
      if (this.llmClient.stream) {
        for await (const event of this.llmClient.stream({
          systemPrompt,
          userMessage: input.userMessage,
        })) {
          if (event.type === "token") {
            assistantText += event.text;
            yield { type: "token", text: event.text };
          } else {
            assistantText = event.result.text || assistantText;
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
        });
        assistantText = result.text;
        this.lastRunMeta = {
          runId: result.runId,
          agentId: result.agentId ?? input.agentId,
        };
        yield { type: "token", text: assistantText };
      }

      yield { type: "assistant_done", text: assistantText };

      const jsonCandidate = extractJsonCandidate(assistantText);
      if (!jsonCandidate) {
        return;
      }

      const parsed = await parseWithRepair(
        assistantText,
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

      yield {
        type: "structured",
        data: parsed.data,
        repaired: parsed.repaired,
      };
      yield { type: "phase_complete", phase: input.phase };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      yield { type: "error", message };
    }
  }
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
