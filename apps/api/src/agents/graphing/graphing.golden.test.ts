import {
  AXIS_LABELS,
  HORIZON_COLORS,
  MatrixPayloadSchema,
  TaskRecordSchema,
  type TaskRecord,
} from "@strategy-coach/shared";
import { describe, expect, it, vi } from "vitest";
import { extractJsonCandidate, parseJsonValue } from "../coaching/extract-json.js";
import type { LlmClient } from "../coaching/types.js";
import { buildRepairPrompt, parseWithRepair } from "../coaching/validation.js";
import icEngineerMatrixScenario from "./fixtures/ic-engineer-matrix-scenario.json";
import {
  buildGraphingRunPrompt,
  buildGraphingSystemPrompt,
  GraphingRunner,
  GraphingValidationOutputSchema,
  buildMatrixFromTaskRecords,
} from "./index.js";

const fixtureTasks = icEngineerMatrixScenario.tasks as TaskRecord[];

describe("graphing prompts", () => {
  it("injects userName into system prompt", () => {
    const system = buildGraphingSystemPrompt({ userName: "Alex" });
    expect(system).toContain("Alex");
    expect(system).not.toContain("{{userName}}");
    expect(system).toContain("0.1.0");
  });

  it("builds run prompt with task payload", () => {
    const tasks = fixtureTasks;
    const { systemPrompt, userMessage } = buildGraphingRunPrompt(
      { userName: "Alex" },
      tasks,
    );
    expect(systemPrompt).toContain("Alex");
    expect(userMessage).toContain("API v2 endpoint migration");
    expect(userMessage).toContain('"tasks"');
  });
});

describe("graphing validation", () => {
  it("parses fixture LLM JSON into GraphingValidationOutput", () => {
    const json = extractJsonCandidate(icEngineerMatrixScenario.assistantResponse);
    expect(json).toBeTruthy();
    const parsed = GraphingValidationOutputSchema.parse(
      parseJsonValue(icEngineerMatrixScenario.assistantResponse),
    );
    expect(parsed.tasks).toHaveLength(icEngineerMatrixScenario.expectedTaskCount);
    for (const task of parsed.tasks) {
      expect(TaskRecordSchema.safeParse(task).success).toBe(true);
    }
  });

  it("repairs invalid graphing output once", async () => {
    const validTask = fixtureTasks[0];
    const result = await parseWithRepair(
      '{"tasks":[{"id":"bad","title":"","source":"manual","horizon":"short","strategicness":2,"relevance":0.5}]}',
      GraphingValidationOutputSchema,
      async () =>
        JSON.stringify({
          tasks: [validTask],
        }),
      "graphing validation",
    );
    expect(result.repaired).toBe(true);
    expect(result.data.tasks[0]?.id).toBe(validTask.id);
  });

  it("builds repair prompt with schema errors", () => {
    const prompt = buildRepairPrompt({
      schemaErrors: "tasks.0.strategicness: Number must be less than or equal to 1",
      rawOutput: "{}",
      phaseInstructions: "Validate tasks",
    });
    expect(prompt).toContain("strategicness");
  });
});

describe("graphing matrix build", () => {
  it("produces valid MatrixPayload from TaskRecord fixture", () => {
    const matrix = buildMatrixFromTaskRecords(
      fixtureTasks,
      "11111111-1111-4111-8111-111111111111",
    );

    const validated = MatrixPayloadSchema.parse(matrix);
    expect(validated.tasks).toHaveLength(icEngineerMatrixScenario.expectedTaskCount);
    expect(validated.axisLabels).toEqual(AXIS_LABELS);
    expect(validated.legend).toEqual(HORIZON_COLORS);

    for (const point of validated.tasks) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(1);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(1);
      expect(point.label.length).toBeGreaterThan(0);
    }
  });

  it("is deterministic for the same scored tasks", () => {
    const assessmentId = "11111111-1111-4111-8111-111111111111";
    const first = buildMatrixFromTaskRecords(fixtureTasks, assessmentId);
    const second = buildMatrixFromTaskRecords(fixtureTasks, assessmentId);
    expect(first).toEqual(second);
  });
});

describe("IC engineer matrix golden scenario", () => {
  it("runs fixture with mocked LLM and returns valid MatrixPayload", async () => {
    const llmClient: LlmClient = {
      send: vi.fn().mockResolvedValue({
        text: icEngineerMatrixScenario.assistantResponse,
        runId: "run-graphing-fixture",
        agentId: "agent-graphing-fixture",
      }),
    };

    const runner = new GraphingRunner({
      apiKey: "test-key",
      llmClient,
    });

    const result = await runner.run({
      userName: icEngineerMatrixScenario.userName,
      tasks: fixtureTasks,
      assessmentId: "11111111-1111-4111-8111-111111111111",
    });

    expect(result.repaired).toBe(false);
    expect(result.promptVersion).toBe("0.1.0");
    expect(result.assistantText).toContain("Alex");
    expect(result.validatedTasks).toHaveLength(icEngineerMatrixScenario.expectedTaskCount);

    const matrix = MatrixPayloadSchema.parse(result.matrix);
    expect(matrix.tasks).toHaveLength(icEngineerMatrixScenario.expectedTaskCount);
    expect(matrix.legend.short?.color).toBe("#E53935");

    const apiV2 = matrix.tasks.find(
      (point) => point.taskId === "11111111-1111-4111-8111-111111111101",
    );
    expect(apiV2).toBeDefined();
    expect(apiV2?.horizon).toBe("long");
    expect(apiV2?.x).toBeCloseTo(0.92, 2);
    expect(apiV2?.y).toBeCloseTo(0.88, 2);
  });
});
