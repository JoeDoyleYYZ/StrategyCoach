import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AXIS_LABELS,
  AssessmentPhaseSchema,
  AssessmentStateSchema,
  CandidateActivitySchema,
  HORIZON_COLORS,
  MatrixAdjustRequestSchema,
  MatrixPayloadSchema,
  OutcomeLogSchema,
  RecommendationSchema,
  TaskRecordSchema,
  UserNameSchema,
} from "./index.js";
import { isUserVisibleChatMessage } from "./coaching-copy.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "fixtures");

function loadFixture<T>(name: string): T {
  const raw = readFileSync(join(fixturesDir, name), "utf-8");
  return JSON.parse(raw) as T;
}

describe("UserNameSchema", () => {
  it("accepts a valid name", () => {
    expect(UserNameSchema.parse("Sarah")).toBe("Sarah");
  });

  it("rejects empty names", () => {
    expect(() => UserNameSchema.parse("   ")).toThrow();
  });
});

describe("AssessmentPhaseSchema", () => {
  it("includes NAME_CAPTURE", () => {
    expect(AssessmentPhaseSchema.parse("NAME_CAPTURE")).toBe("NAME_CAPTURE");
  });

  it("rejects unknown phases", () => {
    expect(() => AssessmentPhaseSchema.parse("INVALID")).toThrow();
  });
});

describe("fixture schemas", () => {
  it("parses task-record.json", () => {
    expect(TaskRecordSchema.parse(loadFixture("task-record.json"))).toBeDefined();
  });

  it("parses candidate-activity.json", () => {
    expect(
      CandidateActivitySchema.parse(loadFixture("candidate-activity.json")),
    ).toBeDefined();
  });

  it("parses matrix-payload.json", () => {
    expect(MatrixPayloadSchema.parse(loadFixture("matrix-payload.json"))).toBeDefined();
  });

  it("parses matrix-adjust-request.json", () => {
    expect(
      MatrixAdjustRequestSchema.parse(loadFixture("matrix-adjust-request.json")),
    ).toBeDefined();
  });

  it("parses recommendation.json", () => {
    expect(RecommendationSchema.parse(loadFixture("recommendation.json"))).toBeDefined();
  });

  it("parses outcome-log.json", () => {
    expect(OutcomeLogSchema.parse(loadFixture("outcome-log.json"))).toBeDefined();
  });

  it("parses assessment-state.json", () => {
    expect(
      AssessmentStateSchema.parse(loadFixture("assessment-state.json")),
    ).toBeDefined();
  });
});

describe("constants", () => {
  it("defines horizon colors per PLAN", () => {
    expect(HORIZON_COLORS.short.color).toBe("#E53935");
    expect(HORIZON_COLORS.medium.color).toBe("#FDD835");
    expect(HORIZON_COLORS.long.color).toBe("#43A047");
    expect(HORIZON_COLORS.very_long.color).toBe("#1E88E5");
  });

  it("defines axis labels", () => {
    expect(AXIS_LABELS.x).toBe("Strategic-ness");
    expect(AXIS_LABELS.y).toBe("Relevance");
  });
});

describe("isUserVisibleChatMessage", () => {
  it("hides internal system messages from chat UI", () => {
    expect(isUserVisibleChatMessage("system")).toBe(false);
    expect(isUserVisibleChatMessage("user")).toBe(true);
    expect(isUserVisibleChatMessage("assistant")).toBe(true);
  });
});
