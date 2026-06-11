import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Agent } from "@cursor/sdk";
import {
  assertRunFinished,
  AgentRunFailedError,
  withAgentRetry,
} from "../agent-retry.js";
import type { LlmClient, LlmSendInput, LlmSendResult } from "./types.js";

export interface CursorLlmClientOptions {
  apiKey: string;
  cwd?: string;
  agentId?: string;
  onAgentCreated?: (agentId: string) => void;
}

export class CursorLlmClient implements LlmClient {
  private agentId?: string;
  private agent: Awaited<ReturnType<typeof Agent.create>> | null = null;

  constructor(private readonly options: CursorLlmClientOptions) {
    this.agentId = options.agentId;
  }

  async send(input: LlmSendInput): Promise<LlmSendResult> {
    return withAgentRetry(async () => {
      const agent = await this.getAgent();
      const prompt = composePrompt(input);
      const run = await agent.send(prompt);
      await run.wait();
      assertRunFinished(run);

      return {
        text: run.result ?? "",
        runId: run.id,
        agentId: this.agentId,
      };
    });
  }

  async *stream(
    input: LlmSendInput,
  ): AsyncGenerator<
    { type: "token"; text: string } | { type: "done"; result: LlmSendResult }
  > {
    const agent = await withAgentRetry(() => this.getAgent());
    const prompt = composePrompt(input);
    let run = await withAgentRetry(() => agent.send(prompt));
    let fullText = "";

    for (let attempt = 0; attempt < 2; attempt++) {
      fullText = "";
      try {
        for await (const event of run.stream()) {
          if (event.type !== "assistant") {
            continue;
          }
          for (const block of event.message.content) {
            if (block.type === "text" && block.text) {
              fullText += block.text;
            }
          }
        }

        await run.wait();
        assertRunFinished(run);
        break;
      } catch (error) {
        if (attempt === 0 && error instanceof AgentRunFailedError) {
          run = await withAgentRetry(() =>
            agent.send(prompt, { local: { force: true } }),
          );
          continue;
        }
        throw error;
      }
    }

    yield {
      type: "done",
      result: {
        text: run.result ?? fullText,
        runId: run.id,
        agentId: this.agentId,
      },
    };
  }

  getAgentId(): string | undefined {
    return this.agentId;
  }

  async dispose(): Promise<void> {
    if (this.agent) {
      this.agent.close();
      this.agent = null;
    }
  }

  private async getAgent(): Promise<Awaited<ReturnType<typeof Agent.create>>> {
    if (this.agent) {
      return this.agent;
    }

    if (this.agentId) {
      this.agent = await withAgentRetry(() =>
        Agent.resume(this.agentId!, {
          apiKey: this.options.apiKey,
          model: { id: "composer-2.5" },
          local: {
            cwd: this.options.cwd ?? coachingWorkspaceCwd(),
            settingSources: [],
          },
        }),
      );
    } else {
      this.agent = await withAgentRetry(() =>
        Agent.create({
          apiKey: this.options.apiKey,
          model: { id: "composer-2.5" },
          local: {
            cwd: this.options.cwd ?? coachingWorkspaceCwd(),
            settingSources: [],
          },
        }),
      );
      this.agentId = this.agent.agentId;
      this.options.onAgentCreated?.(this.agent.agentId);
    }

    return this.agent;
  }
}

function coachingWorkspaceCwd(): string {
  const dir = join(tmpdir(), "strategycoach-coaching");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function composePrompt(input: LlmSendInput): string {
  const history = input.conversationHistory ?? [];
  const historyBlock =
    history.length > 0
      ? history
          .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
          .join("\n\n")
      : "";

  return [
    input.systemPrompt,
    historyBlock ? `\n\nConversation so far:\n${historyBlock}` : "",
    `\n\nUSER: ${input.userMessage}`,
    "\n\nIMPORTANT: You are a coaching interviewer only. Do not use tools, read files, search the codebase, or describe internal validation. Reply with a brief warm coaching message, then a ```json code block with the required structured output.",
  ]
    .filter(Boolean)
    .join("");
}

export function createLlmClient(options: CursorLlmClientOptions): LlmClient {
  return new CursorLlmClient(options);
}
