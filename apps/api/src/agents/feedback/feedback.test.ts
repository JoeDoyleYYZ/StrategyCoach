import type { Recommendation } from "@strategy-coach/shared";
import { describe, expect, it, vi } from "vitest";
import { extractJsonCandidate, parseJsonValue } from "../coaching/extract-json.js";
import type { LlmClient } from "../coaching/types.js";
import { buildRepairPrompt, parseWithRepair } from "../coaching/validation.js";
import matrixSatisfactionFixture from "./fixtures/matrix-satisfaction-response.json";
import outcomeDiscussionFixture from "./fixtures/outcome-discussion-response.json";
import {
  FeedbackRunner,
  MatrixSatisfactionOutputSchema,
  OutcomeDiscussionOutputSchema,
  OutcomeEntrySchema,
  RecommendationDraftSchema,
  RecommendationsOutputSchema,
  buildFeedbackRunPrompt,
  buildFeedbackSystemPrompt,
  persistOutcomes,
  persistRecommendations,
} from "./index.js";
import type { Repositories } from "../../repositories/index.js";

describe("feedback schemas", () => {
  it("parses matrix satisfaction output", () => {
    const json = extractJsonCandidate(matrixSatisfactionFixture.assistantResponse);
    expect(json).toBeTruthy();
    const parsed = MatrixSatisfactionOutputSchema.parse(
      parseJsonValue(matrixSatisfactionFixture.assistantResponse),
    );
    expect(parsed).toEqual(matrixSatisfactionFixture.expected);
  });

  it("parses outcome discussion output", () => {
    const parsed = OutcomeDiscussionOutputSchema.parse(
      parseJsonValue(outcomeDiscussionFixture.assistantResponse),
    );
    expect(parsed.outcomes).toHaveLength(
      outcomeDiscussionFixture.expectedOutcomeCount,
    );
    expect(parsed.outcomesComplete).toBe(true);
    for (const outcome of parsed.outcomes ?? []) {
      expect(OutcomeEntrySchema.safeParse(outcome).success).toBe(true);
    }
  });

  it("parses recommendations output contract for Integration", () => {
    const parsed = RecommendationsOutputSchema.parse({
      recommendations: [
        {
          taskId: "22222222-2222-4222-8222-222222222221",
          type: "delegate",
          body: "Delegate standups.",
        },
      ],
    });
    expect(parsed.recommendations).toHaveLength(1);
    expect(RecommendationDraftSchema.safeParse(parsed.recommendations[0]).success).toBe(
      true,
    );
  });

  it("repairs invalid matrix satisfaction output once", async () => {
    const result = await parseWithRepair(
      '{"matrixSatisfied":"yes"}',
      MatrixSatisfactionOutputSchema,
      async () => matrixSatisfactionFixture.assistantResponse,
      "matrix satisfaction",
    );
    expect(result.repaired).toBe(true);
    expect(result.data.matrixSatisfied).toBe(true);
  });

  it("builds repair prompt with schema errors", () => {
    const prompt = buildRepairPrompt({
      schemaErrors: "matrixSatisfied: Required",
      rawOutput: "{}",
      phaseInstructions: "Matrix satisfaction gate",
    });
    expect(prompt).toContain("matrixSatisfied");
  });
});

describe("feedback prompts", () => {
  it("injects userName into system prompt", () => {
    const system = buildFeedbackSystemPrompt({ userName: "Alex" });
    expect(system).toContain("Alex");
    expect(system).not.toContain("{{userName}}");
    expect(system).toContain("0.1.0");
  });

  it("builds matrix satisfaction run prompt with matrix snapshot", () => {
    const { systemPrompt, userMessage } = buildFeedbackRunPrompt(
      "MATRIX_SATISFACTION",
      { userName: "Alex" },
      "Looks good to me",
      {
        matrix: {
          tasks: [
            {
              taskId: "22222222-2222-4222-8222-222222222221",
              x: 0.2,
              y: 0.3,
              horizon: "short",
              label: "Weekly standup",
            },
          ],
          axisLabels: { x: "Strategic-ness", y: "Relevance" },
          legend: {},
        },
      },
    );
    expect(systemPrompt).toContain("MATRIX_SATISFACTION");
    expect(systemPrompt).toContain("Alex");
    expect(userMessage).toContain("Weekly standup");
    expect(userMessage).toContain("Looks good to me");
  });

  it("builds outcome discussion run prompt with recommendations", () => {
    const { userMessage } = buildFeedbackRunPrompt(
      "OUTCOME_DISCUSSION",
      { userName: "Alex" },
      outcomeDiscussionFixture.userMessage,
      {
        recommendations:
          outcomeDiscussionFixture.recommendations as Recommendation[],
      },
    );
    expect(userMessage).toContain("delegate weekly standup");
    expect(userMessage).toContain("automate status report");
  });
});

describe("feedback runner", () => {
  it("runs matrix satisfaction fixture with mocked LLM", async () => {
    const llmClient: LlmClient = {
      send: vi.fn().mockResolvedValue({
        text: matrixSatisfactionFixture.assistantResponse,
        runId: "run-feedback-matrix",
        agentId: "agent-feedback",
      }),
    };

    const runner = new FeedbackRunner({ apiKey: "test-key", llmClient });
    const result = await runner.run({
      phase: "MATRIX_SATISFACTION",
      userName: matrixSatisfactionFixture.userName,
      userMessage: matrixSatisfactionFixture.userMessage,
    });

    expect(result.repaired).toBe(false);
    expect(result.phase).toBe("MATRIX_SATISFACTION");
    if (result.structuredOutput && "matrixSatisfied" in result.structuredOutput) {
      expect(result.structuredOutput.matrixSatisfied).toBe(true);
      expect(result.structuredOutput.learningHints).toHaveLength(1);
    }
    expect(result.assistantText).toContain("Alex");
  });

  it("runs outcome discussion fixture with mocked LLM", async () => {
    const llmClient: LlmClient = {
      send: vi.fn().mockResolvedValue({
        text: outcomeDiscussionFixture.assistantResponse,
        runId: "run-feedback-outcomes",
      }),
    };

    const runner = new FeedbackRunner({ apiKey: "test-key", llmClient });
    const result = await runner.run({
      phase: "OUTCOME_DISCUSSION",
      userName: outcomeDiscussionFixture.userName,
      userMessage: outcomeDiscussionFixture.userMessage,
      recommendations:
        outcomeDiscussionFixture.recommendations as Recommendation[],
    });

    expect(result.phase).toBe("OUTCOME_DISCUSSION");
    if (result.structuredOutput && "outcomes" in result.structuredOutput) {
      expect(result.structuredOutput.outcomes).toHaveLength(2);
      expect(result.structuredOutput.outcomesComplete).toBe(true);
    }
  });
});

describe("outcome persistence", () => {
  it("persists outcomes and learning hints via repositories", async () => {
    const createdOutcomes: Array<{
      id: string;
      recommendationId: string;
      status: string;
      notes: string | null;
      createdAt: Date;
    }> = [];
    const createdHints: Array<{ hintText: string }> = [];

    const repos = {
      recommendations: {
        listByAssessment: vi.fn().mockResolvedValue([
          {
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
            assessmentId: "11111111-1111-4111-8111-111111111111",
            taskId: "22222222-2222-4222-8222-222222222221",
            type: "delegate",
            body: "Delegate standups",
            createdAt: new Date(),
          },
        ]),
      },
      outcomeLogs: {
        create: vi.fn().mockImplementation(async (input) => {
          const row = {
            id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
            recommendationId: input.recommendationId,
            status: input.status,
            notes: input.notes ?? null,
            createdAt: new Date(),
          };
          createdOutcomes.push(row);
          return row;
        }),
      },
      learningHints: {
        create: vi.fn().mockImplementation(async (input) => {
          createdHints.push({ hintText: input.hintText });
          return {
            id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
            userId: input.userId,
            hintText: input.hintText,
            sourceAssessmentId: input.sourceAssessmentId ?? null,
            createdAt: new Date(),
          };
        }),
      },
    } as unknown as Repositories;

    const persisted = await persistOutcomes(repos, {
      assessmentId: "11111111-1111-4111-8111-111111111111",
      userId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      outcomes: [
        {
          recommendationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
          status: "offloaded",
          notes: "Delegated to team lead",
        },
      ],
      learningHints: ["User offloads standups consistently"],
    });

    expect(persisted).toHaveLength(1);
    expect(persisted[0]?.status).toBe("offloaded");
    expect(createdHints).toHaveLength(1);
    expect(repos.outcomeLogs.create).toHaveBeenCalledOnce();
  });

  it("rejects outcomes for recommendations outside the assessment", async () => {
    const repos = {
      recommendations: {
        listByAssessment: vi.fn().mockResolvedValue([]),
      },
      outcomeLogs: { create: vi.fn() },
      learningHints: { create: vi.fn() },
    } as unknown as Repositories;

    await expect(
      persistOutcomes(repos, {
        assessmentId: "11111111-1111-4111-8111-111111111111",
        userId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        outcomes: [
          {
            recommendationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
            status: "ignored",
          },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("persists recommendations from Coaching output contract", async () => {
    const created: Array<{ taskId: string; type: string; body: string }> = [];
    const repos = {
      recommendations: {
        create: vi.fn().mockImplementation(async (input) => {
          created.push(input);
          return {
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
            assessmentId: input.assessmentId,
            taskId: input.taskId,
            type: input.type,
            body: input.body,
            createdAt: new Date(),
          };
        }),
      },
    } as unknown as Repositories;

    const result = await persistRecommendations(repos, {
      assessmentId: "11111111-1111-4111-8111-111111111111",
      recommendations: [
        {
          taskId: "22222222-2222-4222-8222-222222222221",
          type: "delegate",
          body: "Alex, delegate standups.",
        },
      ],
    });

    expect(result).toHaveLength(1);
    expect(created[0]?.type).toBe("delegate");
  });
});
