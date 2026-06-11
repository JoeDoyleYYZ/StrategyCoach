import {
  MatrixPayloadSchema,
  type MatrixPayload,
  type TaskRecord,
} from "@strategy-coach/shared";
import type { Task } from "../../db/schema.js";
import { buildMatrixPayload } from "../../services/matrix.js";
import { extractJsonCandidate } from "../coaching/extract-json.js";
import { createLlmClient } from "../coaching/llm-client.js";
import type { LlmClient } from "../coaching/types.js";
import { buildRepairPrompt, parseWithRepair } from "../coaching/validation.js";
import {
  PROMPT_VERSION,
  buildGraphingRunPrompt,
  buildGraphingSystemPrompt,
} from "./prompt.js";
import { GraphingValidationOutputSchema } from "./schemas.js";

export interface GraphingRunInput {
  userName?: string;
  tasks: TaskRecord[];
  assessmentId?: string;
  agentId?: string;
}

export interface GraphingRunResult {
  matrix: MatrixPayload;
  validatedTasks: TaskRecord[];
  assistantText: string;
  runId?: string;
  agentId?: string;
  promptVersion: string;
  repaired: boolean;
}

export interface GraphingRunnerDeps {
  apiKey: string;
  llmClient?: LlmClient;
}

export class GraphingRunner {
  private readonly llmClient: LlmClient;

  constructor(deps: GraphingRunnerDeps) {
    this.llmClient =
      deps.llmClient ??
      createLlmClient({
        apiKey: deps.apiKey,
        cwd: process.cwd(),
      });
  }

  async run(input: GraphingRunInput): Promise<GraphingRunResult> {
    const { systemPrompt, userMessage } = buildGraphingRunPrompt(
      { userName: input.userName },
      input.tasks,
    );

    const llmResult = await this.llmClient.send({
      systemPrompt,
      userMessage,
    });

    const assistantText = llmResult.text;
    const phaseInstructions = buildGraphingSystemPrompt({ userName: input.userName });

    const jsonCandidate = extractJsonCandidate(assistantText);
    if (!jsonCandidate) {
      throw new Error("Graphing agent did not return structured JSON");
    }

    const parsed = await parseWithRepair(
      assistantText,
      GraphingValidationOutputSchema,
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

    const validatedTasks = mergeValidatedTasks(input.tasks, parsed.data.tasks);
    const matrix = buildMatrixFromTaskRecords(
      validatedTasks,
      input.assessmentId ?? "00000000-0000-4000-8000-000000000000",
    );

    const validatedMatrix = MatrixPayloadSchema.parse(matrix);

    return {
      matrix: validatedMatrix,
      validatedTasks,
      assistantText,
      runId: llmResult.runId,
      agentId: llmResult.agentId ?? input.agentId,
      promptVersion: PROMPT_VERSION,
      repaired: parsed.repaired,
    };
  }
}

export function createGraphingRunner(deps: GraphingRunnerDeps): GraphingRunner {
  return new GraphingRunner(deps);
}

function mergeValidatedTasks(
  original: TaskRecord[],
  validated: TaskRecord[],
): TaskRecord[] {
  const byId = new Map(validated.map((task) => [task.id, task]));
  return original.map((task) => byId.get(task.id) ?? task);
}

function taskRecordToDbTask(record: TaskRecord, assessmentId: string): Task {
  return {
    id: record.id,
    assessmentId,
    title: record.title,
    description: record.description ?? null,
    source: record.source,
    horizon: record.horizon,
    strategicness: String(record.strategicness),
    relevance: String(record.relevance),
    matrixX: null,
    matrixY: null,
    userAdjusted: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function buildMatrixFromTaskRecords(
  tasks: TaskRecord[],
  assessmentId: string,
): MatrixPayload {
  const dbTasks = tasks.map((task) => taskRecordToDbTask(task, assessmentId));
  return buildMatrixPayload(dbTasks);
}
