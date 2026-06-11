import { describe, expect, it, vi } from "vitest";
import type { AssessmentContext, TaskRecord } from "@strategy-coach/shared";
import { NAME_CAPTURE_GREETING_MESSAGE } from "@strategy-coach/shared";
import { OrchestratorRunner } from "./handlers.js";
import type { Repositories } from "../../repositories/index.js";
import type { CoachingRunner } from "../coaching/runner.js";
import type { FeedbackRunner } from "../feedback/runner.js";

const assessmentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const userId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const baseContext: AssessmentContext = {
  userName: "Alex",
  role: "Engineer",
  seniorityLevel: "IC",
  quarterlyPriorities: ["Ship roadmap"],
};

const scoredTask: TaskRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Standup",
  source: "manual",
  horizon: "short",
  strategicness: 0.2,
  relevance: 0.3,
};

function createMockRepos(overrides?: {
  phase?: string;
  agentId?: string;
}): Repositories {
  let phase = overrides?.phase ?? "NAME_CAPTURE";
  let agentId = overrides?.agentId;
  let status = phase === "NOT_STARTED" ? "NOT_STARTED" : "IN_PROGRESS";

  return {
    users: { updateName: vi.fn() },
    assessments: {
      getById: vi.fn().mockImplementation(async () => ({
        id: assessmentId,
        userId,
        currentPhase: phase,
        status,
        agentId: agentId ?? null,
      })),
      listByUser: vi.fn().mockResolvedValue([]),
      getContext: vi.fn().mockResolvedValue({
        userName: baseContext.userName,
        role: baseContext.role,
        seniorityLevel: baseContext.seniorityLevel,
        quarterlyPriorities: baseContext.quarterlyPriorities,
      }),
      updatePhase: vi.fn().mockImplementation(async (_id, newPhase) => {
        phase = newPhase;
        return { id: assessmentId, currentPhase: phase };
      }),
      updateStatus: vi.fn().mockImplementation(async (_id, newStatus) => {
        status = newStatus;
        return { id: assessmentId, status };
      }),
      setAgentId: vi.fn().mockImplementation(async (_id, newAgentId) => {
        agentId = newAgentId;
        return { id: assessmentId, agentId };
      }),
    },
    tasks: {
      listByAssessment: vi.fn().mockResolvedValue([
        {
          id: scoredTask.id,
          assessmentId,
          title: scoredTask.title,
          description: null,
          source: "manual",
          horizon: scoredTask.horizon,
          strategicness: String(scoredTask.strategicness),
          relevance: String(scoredTask.relevance),
          matrixX: "0.2",
          matrixY: "0.3",
          userAdjusted: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]),
      updateMatrixCoords: vi.fn().mockResolvedValue(undefined),
    },
    chatMessages: {
      append: vi.fn().mockResolvedValue({ id: "msg-1" }),
      listByAssessment: vi.fn().mockResolvedValue([]),
    },
    matrixAdjustments: {},
    recommendations: {
      create: vi.fn().mockResolvedValue({ id: "rec-1" }),
      listByAssessment: vi.fn().mockResolvedValue([]),
    },
    outcomeLogs: { listByAssessment: vi.fn().mockResolvedValue([]) },
    learningHints: {
      create: vi.fn().mockResolvedValue({ id: "hint-1" }),
      listForUser: vi.fn().mockResolvedValue([]),
    },
  } as unknown as Repositories;
}

describe("OrchestratorRunner", () => {
  it("bootstraps NOT_STARTED to NAME_CAPTURE", async () => {
    const repos = createMockRepos({ phase: "NOT_STARTED" });
    const runner = new OrchestratorRunner({ repos, apiKey: "test-key" });

    const result = await runner.bootstrapSession(assessmentId, userId);

    expect(result.started).toBe(true);
    expect(result.phase).toBe("NAME_CAPTURE");
    expect(repos.assessments.updatePhase).toHaveBeenCalledWith(
      assessmentId,
      "NAME_CAPTURE",
    );
    expect(repos.assessments.updateStatus).toHaveBeenCalledWith(
      assessmentId,
      "IN_PROGRESS",
    );
    expect(repos.chatMessages.append).toHaveBeenCalledWith(
      expect.objectContaining({
        assessmentId,
        role: "assistant",
        content: NAME_CAPTURE_GREETING_MESSAGE,
        phase: "NAME_CAPTURE",
      }),
    );
  });

  it("advances NAME_CAPTURE after userName is persisted (reloads context before validate)", async () => {
    let storedUserName: string | undefined;
    const repos = createMockRepos({ phase: "NAME_CAPTURE" });
    repos.assessments.getContext = vi.fn().mockImplementation(async () => ({
      userName: storedUserName,
      role: undefined,
      seniorityLevel: undefined,
      quarterlyPriorities: undefined,
    }));

    const mockCoachingRunner = {
      runTurn: vi
        .fn()
        .mockImplementationOnce(async () => {
          storedUserName = "Alex";
          return {
            assistantText: "Great to meet you, Alex!",
            runId: "run-coaching-1",
            agentId: "agent-123",
            phaseComplete: true,
            promptVersion: "0.1.0",
            repaired: false,
          };
        })
        .mockImplementationOnce(async () => ({
          assistantText: "Alex, tell me about your role — what's your title and scope?",
          runId: "run-coaching-2",
          agentId: "agent-123",
          phaseComplete: false,
          promptVersion: "0.1.0",
          repaired: false,
        })),
    } as unknown as CoachingRunner;

    const runner = new OrchestratorRunner({
      repos,
      apiKey: "test-key",
      coachingRunnerFactory: () => mockCoachingRunner,
    });

    const result = await runner.handleUserMessage({
      assessmentId,
      userId,
      userMessage: "Alex",
    });

    expect(result.phase).toBe("ROLE_CAPTURE");
    expect(result.phaseTransitioned).toBe(true);
    expect(result.followUpAssistantText).toContain("role");
    expect(mockCoachingRunner.runTurn).toHaveBeenCalledTimes(2);
  });

  it("delegates interview phases to CoachingRunner and advances phase", async () => {
    const repos = createMockRepos({ phase: "NAME_CAPTURE" });
    const mockCoachingRunner = {
      runTurn: vi
        .fn()
        .mockResolvedValueOnce({
          assistantText: "Nice to meet you, Alex!",
          runId: "run-coaching-1",
          agentId: "agent-123",
          phaseComplete: true,
          promptVersion: "0.1.0",
          repaired: false,
        })
        .mockResolvedValueOnce({
          assistantText: "Alex, what is your current role?",
          runId: "run-coaching-2",
          agentId: "agent-123",
          phaseComplete: false,
          promptVersion: "0.1.0",
          repaired: false,
        }),
    } as unknown as CoachingRunner;

    const runner = new OrchestratorRunner({
      repos,
      apiKey: "test-key",
      coachingRunnerFactory: () => mockCoachingRunner,
    });

    const result = await runner.handleUserMessage({
      assessmentId,
      userId,
      userMessage: "Alex",
    });

    expect(mockCoachingRunner.runTurn).toHaveBeenCalled();
    expect(result.phase).toBe("ROLE_CAPTURE");
    expect(result.phaseTransitioned).toBe(true);
    expect(result.runId).toBe("run-coaching-1");
  });

  it("plots matrix after TASK_SCORING completes without LLM graphing", async () => {
    const repos = createMockRepos({ phase: "TASK_SCORING" });
    const mockCoachingRunner = {
      runTurn: vi.fn().mockResolvedValue({
        assistantText: "Scoring complete.",
        runId: "run-scoring",
        agentId: "agent-123",
        phaseComplete: true,
        promptVersion: "0.1.0",
        repaired: false,
      }),
    } as unknown as CoachingRunner;

    const runner = new OrchestratorRunner({
      repos,
      apiKey: "test-key",
      coachingRunnerFactory: () => mockCoachingRunner,
    });

    const result = await runner.handleUserMessage({
      assessmentId,
      userId,
      userMessage: "done scoring",
    });

    expect(result.phase).toBe("MATRIX_REVIEW");
    expect(result.matrix).toBeDefined();
    expect(result.matrix?.tasks.length).toBeGreaterThan(0);
    expect(repos.tasks.updateMatrixCoords).toHaveBeenCalled();
  });

  it("completes assessment from FEEDBACK_LOOP via FeedbackRunner", async () => {
    const repos = createMockRepos({ phase: "FEEDBACK_LOOP" });
    const mockFeedbackRunner = {
      run: vi.fn().mockResolvedValue({
        assistantText: "Great quarter, Alex!",
        structuredOutput: {
          outcomesComplete: true,
          assistantMessage: "Great quarter, Alex!",
        },
        phase: "OUTCOME_DISCUSSION",
        runId: "run-feedback",
        agentId: "agent-123",
        promptVersion: "0.1.0",
        repaired: false,
      }),
    } as unknown as FeedbackRunner;

    const runner = new OrchestratorRunner({
      repos,
      apiKey: "test-key",
      feedbackRunnerFactory: () => mockFeedbackRunner,
    });

    const result = await runner.handleUserMessage({
      assessmentId,
      userId,
      userMessage: "Yes, I'm done",
    });

    expect(mockFeedbackRunner.run).toHaveBeenCalledWith(
      expect.objectContaining({ phase: "OUTCOME_DISCUSSION" }),
    );
    expect(result.phase).toBe("COMPLETE");
    expect(result.phaseTransitioned).toBe(true);
    expect(repos.assessments.updateStatus).toHaveBeenCalledWith(
      assessmentId,
      "COMPLETE",
      expect.any(Date),
    );
  });

  it("advances MATRIX_REVIEW to RECOMMENDATIONS when matrix is satisfied", async () => {
    const repos = createMockRepos({ phase: "MATRIX_REVIEW" });
    const mockFeedbackRunner = {
      run: vi.fn().mockResolvedValue({
        assistantText: "Matrix looks good, Alex.",
        structuredOutput: {
          matrixSatisfied: true,
          assistantMessage: "Matrix looks good, Alex.",
        },
        phase: "MATRIX_SATISFACTION",
        runId: "run-matrix",
        promptVersion: "0.1.0",
        repaired: false,
      }),
    } as unknown as FeedbackRunner;

    const runner = new OrchestratorRunner({
      repos,
      apiKey: "test-key",
      feedbackRunnerFactory: () => mockFeedbackRunner,
    });

    const result = await runner.handleUserMessage({
      assessmentId,
      userId,
      userMessage: "Looks good",
    });

    expect(mockFeedbackRunner.run).toHaveBeenCalledWith(
      expect.objectContaining({ phase: "MATRIX_SATISFACTION" }),
    );
    expect(result.phase).toBe("RECOMMENDATIONS");
    expect(result.phaseTransitioned).toBe(true);
  });

  it("injects aggregator nudge for manual tasks", async () => {
    const repos = createMockRepos({ phase: "TASK_COLLECTION" });
    const runner = new OrchestratorRunner({ repos, apiKey: "test-key" });

    const nudge = await runner.injectAggregatorNudge(assessmentId, userId);

    expect(nudge).toContain("Standup");
    expect(repos.chatMessages.append).toHaveBeenCalledWith(
      expect.objectContaining({ role: "system", assessmentId }),
    );
  });
});
