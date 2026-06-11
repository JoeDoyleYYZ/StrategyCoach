import { describe, expect, it } from "vitest";
import { isReadyToAdvancePhase } from "./phase-advance.js";

describe("isReadyToAdvancePhase", () => {
  it("advances name capture when userName is present", () => {
    expect(isReadyToAdvancePhase("NAME_CAPTURE", { userName: "Alex" })).toBe(true);
  });

  it("blocks name capture when readyToAdvance is false", () => {
    expect(
      isReadyToAdvancePhase("NAME_CAPTURE", { userName: "Alex", readyToAdvance: false }),
    ).toBe(false);
  });

  it("requires readyToAdvance for role and priorities", () => {
    expect(
      isReadyToAdvancePhase("ROLE_CAPTURE", {
        role: "Engineer",
        seniorityLevel: "senior_ic",
      }),
    ).toBe(false);
    expect(
      isReadyToAdvancePhase("ROLE_CAPTURE", {
        role: "Engineer",
        seniorityLevel: "senior_ic",
        readyToAdvance: true,
      }),
    ).toBe(true);
  });

  it("requires readyToAdvance for task collection and scoring", () => {
    expect(
      isReadyToAdvancePhase("TASK_COLLECTION", {
        tasks: [{ title: "Ship feature", source: "manual" }],
      }),
    ).toBe(false);
    expect(
      isReadyToAdvancePhase("TASK_COLLECTION", {
        tasks: [{ title: "Ship feature", source: "manual" }],
        readyToAdvance: true,
      }),
    ).toBe(true);
  });
});
