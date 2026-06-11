import { describe, expect, it } from "vitest";
import type { AssessmentContext, TaskRecord } from "@strategy-coach/shared";
import {
  canTransition,
  getNextPhase,
  isUserConfirmation,
  PHASE_ORDER,
  validatePhaseComplete,
} from "./state-machine.js";

const baseContext: AssessmentContext = {
  userName: "Alex",
  role: "Engineer",
  seniorityLevel: "IC",
  quarterlyPriorities: ["Ship Q2 roadmap"],
};

const scoredTask: TaskRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Standup",
  source: "manual",
  horizon: "short",
  strategicness: 0.2,
  relevance: 0.3,
};

describe("orchestrator state machine", () => {
  describe("PHASE_ORDER", () => {
    it("includes all phases from NOT_STARTED through COMPLETE", () => {
      expect(PHASE_ORDER[0]).toBe("NOT_STARTED");
      expect(PHASE_ORDER[PHASE_ORDER.length - 1]).toBe("COMPLETE");
      expect(PHASE_ORDER).toContain("NAME_CAPTURE");
      expect(PHASE_ORDER).toContain("MATRIX_REVIEW");
      expect(PHASE_ORDER).toContain("FEEDBACK_LOOP");
    });
  });

  describe("getNextPhase", () => {
    it("advances linearly through interview phases", () => {
      expect(getNextPhase("NOT_STARTED")).toBe("NAME_CAPTURE");
      expect(getNextPhase("NAME_CAPTURE")).toBe("ROLE_CAPTURE");
      expect(getNextPhase("TASK_SCORING")).toBe("MATRIX_REVIEW");
      expect(getNextPhase("FEEDBACK_LOOP")).toBe("COMPLETE");
      expect(getNextPhase("COMPLETE")).toBeNull();
    });
  });

  describe("canTransition", () => {
    it("allows NOT_STARTED → NAME_CAPTURE", () => {
      expect(canTransition("NOT_STARTED", "NAME_CAPTURE")).toBe(true);
    });

    it("allows single-step forward transitions", () => {
      expect(canTransition("ROLE_CAPTURE", "PRIORITIES_CAPTURE")).toBe(true);
      expect(canTransition("MATRIX_REVIEW", "RECOMMENDATIONS")).toBe(true);
    });

    it("rejects skipping phases", () => {
      expect(canTransition("NAME_CAPTURE", "TASK_COLLECTION")).toBe(false);
      expect(canTransition("NOT_STARTED", "TASK_SCORING")).toBe(false);
    });

    it("rejects transitions from COMPLETE", () => {
      expect(canTransition("COMPLETE", "FEEDBACK_LOOP")).toBe(false);
    });
  });

  describe("validatePhaseComplete", () => {
    it("requires userName after NAME_CAPTURE", () => {
      expect(
        validatePhaseComplete("NAME_CAPTURE", {}, []).ok,
      ).toBe(false);
      expect(
        validatePhaseComplete("NAME_CAPTURE", { userName: "Alex" }, []).ok,
      ).toBe(true);
    });

    it("requires role and seniority after ROLE_CAPTURE", () => {
      expect(
        validatePhaseComplete("ROLE_CAPTURE", { userName: "Alex" }, []).ok,
      ).toBe(false);
      expect(
        validatePhaseComplete("ROLE_CAPTURE", baseContext, []).ok,
      ).toBe(true);
    });

    it("requires priorities after PRIORITIES_CAPTURE", () => {
      expect(
        validatePhaseComplete("PRIORITIES_CAPTURE", {
          userName: "Alex",
          role: "Engineer",
          seniorityLevel: "IC",
        }, []).ok,
      ).toBe(false);
      expect(
        validatePhaseComplete("PRIORITIES_CAPTURE", baseContext, []).ok,
      ).toBe(true);
    });

    it("requires tasks after TASK_COLLECTION", () => {
      expect(
        validatePhaseComplete("TASK_COLLECTION", baseContext, []).ok,
      ).toBe(false);
      expect(
        validatePhaseComplete("TASK_COLLECTION", baseContext, [scoredTask]).ok,
      ).toBe(true);
    });

    it("requires full scoring after TASK_SCORING", () => {
      const incomplete = { ...scoredTask, strategicness: undefined as unknown as number };
      expect(
        validatePhaseComplete("TASK_SCORING", baseContext, [incomplete]).ok,
      ).toBe(false);
      expect(
        validatePhaseComplete("TASK_SCORING", baseContext, [scoredTask]).ok,
      ).toBe(true);
    });
  });

  describe("isUserConfirmation", () => {
    it("detects common confirmation phrases", () => {
      expect(isUserConfirmation("Yes, looks good")).toBe(true);
      expect(isUserConfirmation("confirmed")).toBe(true);
      expect(isUserConfirmation("I'm done")).toBe(true);
      expect(isUserConfirmation("maybe later")).toBe(false);
    });
  });
});
