import { describe, expect, it, vi } from "vitest";
import { buildLearningContext } from "./learning-context.js";
import type { Repositories } from "../repositories/index.js";

describe("learning-context builder", () => {
  it("builds prior-quarter summary and hints prompt block", async () => {
    const repos = {
      learningHints: {
        listForUser: vi.fn().mockResolvedValue([
          {
            id: "hint-1",
            userId: "user-1",
            hintText: "Rates standups as low strategic",
            sourceAssessmentId: "assess-q1",
            createdAt: new Date("2026-03-01"),
          },
        ]),
      },
      assessments: {
        listByUser: vi.fn().mockResolvedValue([
          {
            id: "assess-q1",
            userId: "user-1",
            quarterLabel: "2026-Q1",
            status: "COMPLETE",
            currentPhase: "COMPLETE",
            completedAt: new Date("2026-03-15"),
            createdAt: new Date(),
            updatedAt: new Date(),
            agentId: null,
          },
        ]),
      },
      recommendations: {
        listByAssessment: vi.fn().mockResolvedValue([
          {
            id: "rec-1",
            assessmentId: "assess-q1",
            taskId: "task-1",
            type: "delegate",
            body: "Delegate standups",
            createdAt: new Date(),
          },
        ]),
      },
      outcomeLogs: {
        listByAssessment: vi.fn().mockResolvedValue([
          {
            id: "out-1",
            recommendationId: "rec-1",
            status: "offloaded",
            notes: null,
            createdAt: new Date(),
          },
        ]),
      },
      tasks: {
        listByAssessment: vi.fn().mockResolvedValue([
          {
            id: "task-1",
            assessmentId: "assess-q1",
            title: "Weekly standup",
            description: null,
            source: "manual",
            horizon: "short",
            strategicness: "0.2",
            relevance: "0.4",
            matrixX: null,
            matrixY: null,
            userAdjusted: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]),
      },
    } as unknown as Repositories;

    const context = await buildLearningContext(repos, "user-1");

    expect(context.hints).toHaveLength(1);
    expect(context.hints[0]?.hintText).toContain("standups");
    expect(context.priorQuarterSummaries).toHaveLength(1);
    expect(context.priorQuarterSummaries[0]?.quarterLabel).toBe("2026-Q1");
    expect(context.priorQuarterSummaries[0]?.offloadedTaskTitles).toContain(
      "Weekly standup",
    );
    expect(context.priorQuarterSummaries[0]?.outcomeCounts.offloaded).toBe(1);
    expect(context.promptBlock).toContain("Tuning hints");
    expect(context.promptBlock).toContain("2026-Q1");
    expect(context.promptBlock).toContain("Weekly standup");
  });

  it("returns empty prompt block when no prior data", async () => {
    const repos = {
      learningHints: { listForUser: vi.fn().mockResolvedValue([]) },
      assessments: { listByUser: vi.fn().mockResolvedValue([]) },
      recommendations: { listByAssessment: vi.fn() },
      outcomeLogs: { listByAssessment: vi.fn() },
      tasks: { listByAssessment: vi.fn() },
    } as unknown as Repositories;

    const context = await buildLearningContext(repos, "user-1");

    expect(context.hints).toHaveLength(0);
    expect(context.priorQuarterSummaries).toHaveLength(0);
    expect(context.promptBlock).toBe("");
  });
});
