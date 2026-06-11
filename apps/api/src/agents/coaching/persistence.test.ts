import { describe, expect, it, vi } from "vitest";
import { persistTaskScoring } from "./persistence.js";

describe("persistTaskScoring", () => {
  it("matches scored tasks by title when the model sends a wrong id", async () => {
    const taskRow = {
      id: "cf8466b5-e195-4b7c-bb02-7dbb25d206f3",
      assessmentId: "assessment-1",
      title: "Q2 Planning",
      description: null,
      source: "manual" as const,
      horizon: null,
      strategicness: null,
      relevance: null,
      matrixX: null,
      matrixY: null,
      userAdjusted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const update = vi.fn().mockResolvedValue({
      ...taskRow,
      horizon: "medium",
      strategicness: "0.8",
      relevance: "0.85",
    });

    await persistTaskScoring(
      {
        tasks: {
          listByAssessment: vi.fn().mockResolvedValue([taskRow]),
          update,
        },
      } as never,
      "assessment-1",
      {
        tasks: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            title: "Q2 Planning",
            source: "manual",
            horizon: "medium",
            strategicness: 0.8,
            relevance: 0.85,
          },
        ],
        readyToAdvance: false,
      },
    );

    expect(update).toHaveBeenCalledWith("cf8466b5-e195-4b7c-bb02-7dbb25d206f3", {
      title: "Q2 Planning",
      description: undefined,
      horizon: "medium",
      strategicness: 0.8,
      relevance: 0.85,
    });
  });
});
