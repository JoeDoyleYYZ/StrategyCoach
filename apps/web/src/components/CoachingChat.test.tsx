import { cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { CoachingChat, type CoachingChatHandle } from "./CoachingChat";

vi.mock("../api/client", () => ({
  getWebSocketUrl: () => "ws://localhost:0/mock",
}));

describe("CoachingChat scroll restoration", () => {
  beforeEach(() => {
    class MockWebSocket {
      static OPEN = 1;
      readyState = MockWebSocket.OPEN;
      close = vi.fn();
      send = vi.fn();
    }
    vi.stubGlobal("WebSocket", MockWebSocket as unknown as typeof WebSocket);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("scrolls the message list to the bottom when the tab becomes active", async () => {
    const messages = Array.from({ length: 30 }, (_, index) => ({
      id: `msg-${index}`,
      role: "assistant" as const,
      content: `Message ${index}`,
      phase: "TASK_SCORING" as const,
    }));

    const { rerender } = render(
      <CoachingChat
        assessmentId="test-assessment"
        currentPhase="TASK_SCORING"
        initialMessages={messages}
        isActive={false}
      />,
    );

    const messageList = document.querySelector<HTMLDivElement>(".message-list");
    if (!messageList) {
      throw new Error("message list not found");
    }

    Object.defineProperty(messageList, "clientHeight", {
      configurable: true,
      value: 200,
    });
    Object.defineProperty(messageList, "scrollHeight", {
      configurable: true,
      value: 1200,
    });

    messageList.scrollTop = 0;

    rerender(
      <CoachingChat
        assessmentId="test-assessment"
        currentPhase="TASK_SCORING"
        initialMessages={messages}
        isActive
      />,
    );

    await vi.waitFor(() => {
      expect(messageList.scrollTop).toBe(1200);
    });
  });

  it("exposes scrollToLatest for parent tab navigation", async () => {
    let handle: CoachingChatHandle | null = null;

    function Harness() {
      return (
        <CoachingChat
          ref={(value) => {
            handle = value;
          }}
          assessmentId="test-assessment"
          currentPhase="TASK_SCORING"
          initialMessages={[
            {
              id: "msg-1",
              role: "assistant",
              content: "Latest prompt",
              phase: "TASK_SCORING",
            },
          ]}
          isActive
        />
      );
    }

    render(<Harness />);

    const messageList = document.querySelector<HTMLDivElement>(".message-list")!;
    Object.defineProperty(messageList, "clientHeight", {
      configurable: true,
      value: 200,
    });
    Object.defineProperty(messageList, "scrollHeight", {
      configurable: true,
      value: 800,
    });
    messageList.scrollTop = 0;

    handle?.scrollToLatest();

    await vi.waitFor(() => {
      expect(messageList.scrollTop).toBe(800);
    });
  });
});
