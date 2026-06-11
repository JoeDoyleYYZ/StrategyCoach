import { describe, expect, it, vi } from "vitest";
import { TaskRecordSchema } from "@strategy-coach/shared";
import {
  getNextInterviewPhase,
  COACHING_INTERVIEW_PHASES,
} from "./index.js";
import icEngineerScenario from "./fixtures/ic-engineer-scenario.json";
import {
  buildCoachingPhasePrompt,
  buildCoachingSystemPrompt,
  injectPromptTemplate,
} from "./prompts.js";
import {
  NameCaptureOutputSchema,
  PrioritiesCaptureOutputSchema,
  RoleCaptureOutputSchema,
  TaskCollectionOutputSchema,
  TaskScoringOutputSchema,
  getPhaseOutputSchema,
} from "./schemas.js";
import { extractJsonCandidate, parseJsonValue } from "./extract-json.js";
import { buildRepairPrompt, parseWithRepair } from "./validation.js";
import type { CoachingInterviewPhase, LlmClient } from "./types.js";
import { CoachingRunner } from "./runner.js";
import type { Repositories } from "../../repositories/index.js";
import type { AssessmentContext, TaskRecord } from "@strategy-coach/shared";

vi.mock("../../db/client.js", () => {
  const mockWhere = vi.fn().mockResolvedValue(undefined);
  const mockSet = vi.fn().mockReturnValue({ where: mockWhere });
  const mockUpdate = vi.fn().mockReturnValue({ set: mockSet });
  return {
    getDb: () => ({ update: mockUpdate }),
  };
});

function createMockRepos(): Repositories {
  const tasks = new Map<
    string,
    {
      id: string;
      assessmentId: string;
      title: string;
      description: string | null;
      source: "manual";
      horizon: "short" | "medium" | "long" | "very_long" | null;
      strategicness: string | null;
      relevance: string | null;
    }
  >();

  return {
    users: {
      updateName: vi.fn().mockResolvedValue({ id: "user-1", name: "Alex" }),
    },
    assessments: {
      updatePhase: vi.fn(),
    },
    tasks: {
      create: vi.fn().mockImplementation(async (input) => {
        const id = crypto.randomUUID();
        const row = {
          id,
          assessmentId: input.assessmentId,
          title: input.title,
          description: input.description ?? null,
          source: input.source ?? "manual",
          horizon: null,
          strategicness: null,
          relevance: null,
        };
        tasks.set(id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async (id, input) => {
        let existing = tasks.get(id);
        if (!existing) {
          existing = {
            id,
            assessmentId: "11111111-1111-4111-8111-111111111111",
            title: input.title ?? "Untitled",
            description: input.description ?? null,
            source: "manual",
            horizon: null,
            strategicness: null,
            relevance: null,
          };
          tasks.set(id, existing);
        }
        const updated = {
          ...existing,
          title: input.title ?? existing.title,
          description: input.description ?? existing.description,
          horizon: input.horizon ?? existing.horizon,
          strategicness:
            input.strategicness !== undefined
              ? String(input.strategicness)
              : existing.strategicness,
          relevance:
            input.relevance !== undefined
              ? String(input.relevance)
              : existing.relevance,
        };
        tasks.set(id, updated);
        return updated;
      }),
      listByAssessment: vi.fn().mockImplementation(async (id: string) =>
        Array.from(tasks.values()).filter((task) => task.assessmentId === id),
      ),
      getById: vi.fn(),
      delete: vi.fn(),
      updateMatrixCoords: vi.fn(),
    },
    chatMessages: {
      append: vi.fn().mockResolvedValue({ id: crypto.randomUUID() }),
      listByAssessment: vi.fn().mockResolvedValue([]),
    },
    matrixAdjustments: { append: vi.fn() },
    recommendations: { create: vi.fn(), listByAssessment: vi.fn() },
    outcomeLogs: { create: vi.fn(), listByRecommendation: vi.fn() },
    learningHints: { create: vi.fn(), listForUser: vi.fn() },
  } as unknown as Repositories;
}

describe("coaching prompts", () => {
  it("injects userName into system and phase prompts", () => {
    const system = buildCoachingSystemPrompt({ userName: "Alex" });
    expect(system).toContain("Alex");
    expect(system).not.toContain("{{userName}}");

    const role = buildCoachingPhasePrompt("ROLE_CAPTURE", { userName: "Alex" });
    expect(role).toContain("Alex");
  });

  it("replaces template variables via injectPromptTemplate", () => {
    const result = injectPromptTemplate("Hello {{userName}} v{{PROMPT_VERSION}}", {
      userName: "Alex",
      PROMPT_VERSION: "0.1.0",
    });
    expect(result).toBe("Hello Alex v0.1.0");
  });
});

describe("coaching validation", () => {
  it("extracts JSON from fenced model output", () => {
    const raw = 'Thanks!\n```json\n{"userName":"Alex"}\n```';
    expect(parseJsonValue(raw)).toEqual({ userName: "Alex" });
    expect(extractJsonCandidate(raw)).toContain('"userName"');
  });

  it("repairs invalid output once", async () => {
    const result = await parseWithRepair(
      '{"userName":""}',
      NameCaptureOutputSchema,
      async (request) => {
        expect(request.schemaErrors).toContain("Name is required");
        return '{"userName":"Alex"}';
      },
      "name phase",
    );
    expect(result.data.userName).toBe("Alex");
    expect(result.repaired).toBe(true);
  });

  it("builds repair prompt with schema errors", () => {
    const prompt = buildRepairPrompt({
      schemaErrors: "userName: Required",
      rawOutput: "{}",
      phaseInstructions: "Capture name",
    });
    expect(prompt).toContain("userName: Required");
    expect(prompt).toContain("Capture name");
  });
});

describe("coaching phase order", () => {
  it("walks NAME_CAPTURE through TASK_SCORING", () => {
    expect(COACHING_INTERVIEW_PHASES).toEqual([
      "NAME_CAPTURE",
      "ROLE_CAPTURE",
      "PRIORITIES_CAPTURE",
      "TASK_COLLECTION",
      "TASK_SCORING",
    ]);
    expect(getNextInterviewPhase("NAME_CAPTURE")).toBe("ROLE_CAPTURE");
    expect(getNextInterviewPhase("TASK_SCORING")).toBeNull();
  });
});

describe("IC engineer golden scenario", () => {
  it("validates fixture structured outputs for each phase", () => {
    const scenario = icEngineerScenario;
    const schemas = {
      NAME_CAPTURE: NameCaptureOutputSchema,
      ROLE_CAPTURE: RoleCaptureOutputSchema,
      PRIORITIES_CAPTURE: PrioritiesCaptureOutputSchema,
      TASK_COLLECTION: TaskCollectionOutputSchema,
      TASK_SCORING: TaskScoringOutputSchema,
    } as const;

    let tasks: Array<{ id: string; title: string }> = [];

    for (const turn of scenario.turns) {
      const schema = schemas[turn.phase as keyof typeof schemas];
      const json = extractJsonCandidate(turn.assistantResponse);
      expect(json, `JSON in ${turn.phase}`).toBeTruthy();
      const parsed = schema.parse(parseJsonValue(turn.assistantResponse));

      if (turn.phase === "NAME_CAPTURE") {
        expect(parsed).toMatchObject({ userName: scenario.context.userName });
      }
      if (turn.phase === "TASK_COLLECTION") {
        const collection = TaskCollectionOutputSchema.parse(parsed);
        tasks = collection.tasks;
        expect(tasks).toHaveLength(scenario.expectedTaskCount);
      }
      if (turn.phase === "TASK_SCORING") {
        const scoring = TaskScoringOutputSchema.parse(parsed);
        expect(scoring.tasks).toHaveLength(scenario.expectedTaskCount);
        for (const task of scoring.tasks) {
          expect(TaskRecordSchema.safeParse(task).success).toBe(true);
        }
      }
    }
  });

  it("keeps collecting tasks until readyToAdvance is true", async () => {
    const repos = createMockRepos();
    const llmClient: LlmClient = {
      send: vi.fn().mockImplementation(async () => ({
        text: `Got one task so far.\n\n\`\`\`json\n{"tasks":[{"title":"Ship API v2","source":"manual"}],"readyToAdvance":false}\n\`\`\``,
        runId: "run-partial",
        agentId: "agent-fixture",
      })),
    };

    const runner = new CoachingRunner({
      repos,
      apiKey: "test-key",
      llmClient,
    });

    const result = await runner.runTurn({
      assessmentId: "11111111-1111-4111-8111-111111111111",
      userId: "22222222-2222-4222-8222-222222222222",
      phase: "TASK_COLLECTION",
      userMessage: "I'm working on API v2 migration",
      context: { userName: "Alex", role: "Engineer", seniorityLevel: "senior_ic" },
      tasks: [],
    });

    expect(result.phaseComplete).toBe(false);
    expect(result.structuredOutput).toMatchObject({
      readyToAdvance: false,
      tasks: [{ title: "Ship API v2", source: "manual" }],
    });
    expect(repos.tasks.create).toHaveBeenCalled();
  });

  it("runs fixture transcript with mocked LLM through all interview phases", async () => {
    const repos = createMockRepos();
    let turnIndex = 0;

    const llmClient: LlmClient = {
      send: vi.fn().mockImplementation(async () => {
        const turn = icEngineerScenario.turns[turnIndex];
        return {
          text: turn.assistantResponse,
          runId: `run-${turnIndex}`,
          agentId: "agent-fixture",
        };
      }),
      stream: vi.fn().mockImplementation(async function* () {
        const turn = icEngineerScenario.turns[turnIndex];
        const text = turn.assistantResponse;
        yield { type: "token" as const, text };
        yield {
          type: "done" as const,
          result: { text, runId: `run-${turnIndex}`, agentId: "agent-fixture" },
        };
      }),
    };

    const runner = new CoachingRunner({
      repos,
      apiKey: "test-key",
      llmClient,
    });

    let context: AssessmentContext = {};
    let tasks: TaskRecord[] = [];

    for (const turn of icEngineerScenario.turns) {
      const result = await runner.runTurn({
        assessmentId: "11111111-1111-4111-8111-111111111111",
        userId: "22222222-2222-4222-8222-222222222222",
        phase: turn.phase as CoachingInterviewPhase,
        userMessage: turn.userMessage,
        context,
        tasks,
      });

      expect(result.phaseComplete).toBe(true);
      expect(result.structuredOutput).toBeDefined();

      if (turn.phase === "NAME_CAPTURE") {
        context = {
          ...context,
          userName: (result.structuredOutput as { userName: string }).userName,
        };
      } else if (turn.phase === "ROLE_CAPTURE") {
        const out = result.structuredOutput as {
          role: string;
          seniorityLevel: string;
        };
        context = { ...context, role: out.role, seniorityLevel: out.seniorityLevel };
      } else if (turn.phase === "PRIORITIES_CAPTURE") {
        context = {
          ...context,
          quarterlyPriorities: (
            result.structuredOutput as { quarterlyPriorities: string[] }
          ).quarterlyPriorities,
        };
      } else if (turn.phase === "TASK_SCORING") {
        tasks = (result.structuredOutput as { tasks: TaskRecord[] }).tasks;
      }

      turnIndex += 1;
    }

    expect(context).toMatchObject({
      userName: "Alex",
      role: "Senior Software Engineer, Platform",
      seniorityLevel: "senior_ic",
    });
    expect(tasks).toHaveLength(icEngineerScenario.expectedTaskCount);
    expect(repos.chatMessages.append).toHaveBeenCalled();
    expect(repos.users.updateName).toHaveBeenCalledWith(
      "22222222-2222-4222-8222-222222222222",
      "Alex",
    );
  });
});

describe("phase output schemas", () => {
  it("resolves schema per interview phase", () => {
    expect(getPhaseOutputSchema("NAME_CAPTURE")).toBe(NameCaptureOutputSchema);
    expect(getPhaseOutputSchema("TASK_SCORING")).toBe(TaskScoringOutputSchema);
  });
});
