import { describe, expect, it } from "vitest";
import { CandidateActivitySchema } from "@strategy-coach/shared";
import manualTasksFixture from "./fixtures/manual-tasks.json";
import expectedNudgeOutput from "./fixtures/aggregator-nudge-output.json";
import {
  AggregatorOutputSchema,
  buildAggregatorSystemPrompt,
  buildValidationNudge,
  normalizeManualTask,
  normalizeManualTasks,
  runAggregator,
  type ManualTaskInput,
} from "./index.js";

describe("aggregator manual normalization", () => {
  it("normalizes a single manual task with description as notes", () => {
    const input: ManualTaskInput = {
      id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      title: "Weekly standup",
      description: "Recurring team sync",
    };

    const result = normalizeManualTask(input);

    expect(CandidateActivitySchema.parse(result)).toEqual({
      id: input.id,
      title: "Weekly standup",
      notes: "Recurring team sync",
      source: "manual",
    });
  });

  it("prefers explicit notes over description", () => {
    const result = normalizeManualTask({
      id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
      title: "Quarterly planning review",
      description: "from description",
      notes: "Cross-functional alignment",
    });

    expect(result.notes).toBe("Cross-functional alignment");
    expect(result.source).toBe("manual");
  });

  it("omits notes when description is blank", () => {
    const result = normalizeManualTask({
      id: "d4e5f6a7-b8c9-0123-def0-234567890123",
      title: "Code review backlog",
      description: "",
    });

    expect(result.notes).toBeUndefined();
  });

  it("generates a UUID when id is missing", () => {
    const result = normalizeManualTask({ title: "Ad-hoc task" });
    expect(result.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("normalizes fixture manual tasks to CandidateActivity[]", () => {
    const candidates = normalizeManualTasks(manualTasksFixture as ManualTaskInput[]);

    expect(candidates).toHaveLength(3);
    for (const candidate of candidates) {
      expect(CandidateActivitySchema.safeParse(candidate).success).toBe(true);
      expect(candidate.source).toBe("manual");
    }
  });
});

describe("aggregator nudge output", () => {
  it("builds personalized validation nudge for multiple tasks", () => {
    const candidates = normalizeManualTasks(manualTasksFixture as ManualTaskInput[]);
    const nudge = buildValidationNudge(candidates, { userName: "Alex" });

    expect(nudge).toBe(
      "Alex, you listed: Weekly standup, Quarterly planning review, and Code review backlog — still accurate? Anything missing?",
    );
  });

  it("builds nudge without userName prefix", () => {
    const candidates = normalizeManualTasks([
      { id: "b2c3d4e5-f6a7-8901-bcde-f12345678901", title: "Weekly standup" },
    ]);
    const nudge = buildValidationNudge(candidates);

    expect(nudge).toBe(
      "You listed: Weekly standup — still accurate? Anything missing?",
    );
  });

  it("handles empty task list with onboarding prompt", () => {
    expect(buildValidationNudge([])).toBe(
      "I don't see any tasks listed yet — what are you working on this quarter?",
    );
  });

  it("runAggregator produces schema-valid AggregatorOutput matching fixture", () => {
    const { output } = runAggregator({
      manualTasks: manualTasksFixture as ManualTaskInput[],
      context: { userName: "Alex" },
    });

    expect(AggregatorOutputSchema.parse(output)).toEqual(expectedNudgeOutput);
  });

  it("includes prompt version and system prompt in run result", () => {
    const result = runAggregator({
      manualTasks: manualTasksFixture as ManualTaskInput[],
      context: { userName: "Alex" },
    });

    expect(result.promptVersion).toBe("0.1.0");
    expect(result.systemPrompt).toContain("Data Aggregator Agent");
    expect(result.systemPrompt).toContain("0.1.0");
    expect(result.candidates).toHaveLength(3);
  });

  it("buildAggregatorSystemPrompt injects userName and prompt version", () => {
    const prompt = buildAggregatorSystemPrompt({ userName: "Alex" });

    expect(prompt).toContain("Alex");
    expect(prompt).toContain("0.1.0");
    expect(prompt).toContain("still accurate?");
  });
});
