import { describe, expect, it } from "vitest";
import {
  AGENT_NOT_CONFIGURED_MESSAGE,
  AGENT_UNAVAILABLE_MESSAGE,
  assertRunFinished,
  AgentRunFailedError,
  isAgentConfigured,
  toUserFacingAgentError,
} from "./agent-retry.js";

describe("agent-retry", () => {
  it("isAgentConfigured returns false for empty key", () => {
    expect(isAgentConfigured(undefined)).toBe(false);
    expect(isAgentConfigured("")).toBe(false);
    expect(isAgentConfigured("  ")).toBe(false);
    expect(isAgentConfigured("key-123")).toBe(true);
  });

  it("assertRunFinished throws AgentRunFailedError on non-finished status", () => {
    expect(() =>
      assertRunFinished({ id: "run-1", status: "error" }),
    ).toThrow(AgentRunFailedError);
    expect(() =>
      assertRunFinished({ id: "run-1", status: "finished" }),
    ).not.toThrow();
  });

  it("toUserFacingAgentError maps missing key", () => {
    expect(toUserFacingAgentError(new Error("x"), false)).toBe(
      AGENT_NOT_CONFIGURED_MESSAGE,
    );
  });

  it("toUserFacingAgentError maps run failures when configured", () => {
    expect(
      toUserFacingAgentError(
        new AgentRunFailedError("r1", "error"),
        true,
      ),
    ).toBe(AGENT_UNAVAILABLE_MESSAGE);
  });
});
