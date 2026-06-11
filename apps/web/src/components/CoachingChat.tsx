import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, forwardRef } from "react";
import type { AssessmentPhase, ChatMessage } from "@strategy-coach/shared";
import {
  isUserVisibleChatMessage,
  NAME_CAPTURE_GREETING_MESSAGE,
} from "@strategy-coach/shared";
import { getWebSocketUrl } from "../api/client";
import { formatPhase } from "../utils/phaseLabels";

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "degraded";

interface CoachingChatProps {
  assessmentId: string;
  currentPhase: AssessmentPhase;
  initialMessages?: ChatMessage[];
  isActive?: boolean;
  onPhaseChange?: (phase: AssessmentPhase) => void;
  onMatrixReady?: (matrix: unknown) => void;
}

export interface CoachingChatHandle {
  scrollToLatest: () => void;
}

function scrollMessageListToBottom(list: HTMLDivElement | null): void {
  if (!list) return;
  list.scrollTop = list.scrollHeight;
}

const STREAMING_ID = "assistant-streaming";

const NAME_CAPTURE_GREETING: ChatMessage = {
  id: "welcome-name-capture",
  role: "assistant",
  content: NAME_CAPTURE_GREETING_MESSAGE,
  phase: "NAME_CAPTURE",
};

function visibleChatMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.filter((message) => isUserVisibleChatMessage(message.role));
}

type ServerEvent =
  | {
      type: "connected";
      phase: AssessmentPhase;
      messages: Array<{
        id: string;
        role: string;
        content: string;
        phase: string;
      }>;
      agentAvailable?: boolean;
    }
  | { type: "token"; text: string }
  | {
      type: "assistant_done";
      content: string;
      phase: AssessmentPhase;
      phaseTransitioned: boolean;
      previousPhase?: AssessmentPhase;
    }
  | { type: "phase_transition"; from: AssessmentPhase; to: AssessmentPhase }
  | { type: "matrix_ready"; matrix: unknown }
  | { type: "error"; message: string };

function mapServerMessage(message: {
  id: string;
  role: string;
  content: string;
  phase: string;
}): ChatMessage {
  return {
    id: message.id,
    role: message.role as ChatMessage["role"],
    content: message.content,
    phase: message.phase as AssessmentPhase,
  };
}

export const CoachingChat = forwardRef<CoachingChatHandle, CoachingChatProps>(
  function CoachingChat(
    {
      assessmentId,
      currentPhase,
      initialMessages = [],
      isActive = true,
      onPhaseChange,
      onMatrixReady,
    },
    ref,
  ) {
  const [messages, setMessages] = useState<ChatMessage[]>(
    visibleChatMessages(initialMessages),
  );
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");
  const [agentAvailable, setAgentAvailable] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const endAnchorRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const liveChatRef = useRef(false);
  const isActiveRef = useRef(isActive);
  const scrollRetryTimersRef = useRef<number[]>([]);

  isActiveRef.current = isActive;

  const clearScrollRetries = useCallback(() => {
    for (const timer of scrollRetryTimersRef.current) {
      window.clearTimeout(timer);
    }
    scrollRetryTimersRef.current = [];
  }, []);

  const scrollToLatest = useCallback((force = false) => {
    const attempt = () => {
      if (!force && !isActiveRef.current) return;
      scrollMessageListToBottom(listRef.current);
    };

    attempt();
    requestAnimationFrame(() => {
      attempt();
      requestAnimationFrame(attempt);
    });

    clearScrollRetries();
    for (const delay of [0, 50, 150, 300]) {
      scrollRetryTimersRef.current.push(
        window.setTimeout(attempt, delay),
      );
    }
  }, [clearScrollRetries]);

  useImperativeHandle(
    ref,
    () => ({ scrollToLatest: () => scrollToLatest(true) }),
    [scrollToLatest],
  );

  useEffect(() => {
    if (liveChatRef.current) return;
    setMessages(visibleChatMessages(initialMessages));
  }, [initialMessages]);

  useEffect(() => {
    if (visibleChatMessages(messages).length === 0 && currentPhase === "NAME_CAPTURE") {
      setMessages([NAME_CAPTURE_GREETING]);
    }
  }, [messages, currentPhase]);

  useLayoutEffect(() => {
    if (!isActive) {
      clearScrollRetries();
      return;
    }

    scrollToLatest(true);

    const list = listRef.current;
    if (!list) return;

    const observer = new ResizeObserver(() => {
      scrollMessageListToBottom(list);
    });
    observer.observe(list);

    return () => {
      observer.disconnect();
      clearScrollRetries();
    };
  }, [isActive, messages, scrollToLatest, clearScrollRetries]);

  useEffect(() => {
    return () => clearScrollRetries();
  }, [clearScrollRetries]);

  const handleServerEvent = useCallback(
    (data: ServerEvent) => {
      switch (data.type) {
        case "connected": {
          liveChatRef.current = true;
          setConnectionStatus(data.agentAvailable === false ? "degraded" : "connected");
          setAgentAvailable(data.agentAvailable !== false);
          const visible = data.messages
            .filter((message) => isUserVisibleChatMessage(message.role))
            .map(mapServerMessage);
          if (visible.length > 0) {
            setMessages(visible);
          } else if (data.phase === "NAME_CAPTURE") {
            setMessages([NAME_CAPTURE_GREETING]);
          }
          if (data.phase !== currentPhase) {
            onPhaseChange?.(data.phase);
          }
          break;
        }
        case "token": {
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.id === STREAMING_ID && last.role === "assistant") {
              return [
                ...prev.slice(0, -1),
                { ...last, content: last.content + data.text },
              ];
            }
            return [
              ...prev,
              {
                id: STREAMING_ID,
                role: "assistant",
                content: data.text,
                phase: currentPhase,
              },
            ];
          });
          break;
        }
        case "assistant_done": {
          setMessages((prev) => {
            const withoutStreaming = prev.filter((m) => m.id !== STREAMING_ID);
            return [
              ...withoutStreaming,
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: data.content,
                phase: data.phase,
              },
            ];
          });
          onPhaseChange?.(data.phase);
          break;
        }
        case "phase_transition": {
          onPhaseChange?.(data.to);
          break;
        }
        case "matrix_ready": {
          onMatrixReady?.(data.matrix);
          break;
        }
        case "error": {
          setAgentAvailable(false);
          setConnectionStatus("degraded");
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== STREAMING_ID),
            {
              id: crypto.randomUUID(),
              role: "system",
              content: data.message,
              phase: currentPhase,
            },
          ]);
          break;
        }
        default:
          break;
      }
    },
    [currentPhase, onMatrixReady, onPhaseChange],
  );

  useEffect(() => {
    let cancelled = false;
    let connectTimer: ReturnType<typeof setTimeout> | undefined;

    setConnectionStatus("connecting");

    const ws = new WebSocket(getWebSocketUrl(assessmentId));
    wsRef.current = ws;

    connectTimer = setTimeout(() => {
      if (!cancelled && ws.readyState !== WebSocket.OPEN) {
        setConnectionStatus("degraded");
        setAgentAvailable(false);
        setMessages((prev) => {
          if (prev.some((m) => m.role === "system")) return prev;
          return [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "system",
              content:
                "Could not connect to the coaching session. Check that the API is running and refresh the page.",
              phase: currentPhase,
            },
          ];
        });
      }
    }, 10_000);

    ws.onopen = () => {
      if (!cancelled) {
        clearTimeout(connectTimer);
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string) as ServerEvent;
        if (!cancelled) {
          handleServerEvent(data);
        }
      } catch {
        /* ignore malformed frames */
      }
    };

    ws.onerror = () => {
      if (!cancelled && ws.readyState !== WebSocket.OPEN) {
        setConnectionStatus("degraded");
      }
    };

    ws.onclose = () => {
      if (cancelled) return;
      clearTimeout(connectTimer);
      setConnectionStatus((prev) =>
        prev === "connected" ? "disconnected" : prev === "connecting" ? "degraded" : prev,
      );
    };

    return () => {
      cancelled = true;
      clearTimeout(connectTimer);
      ws.close();
      wsRef.current = null;
    };
  }, [assessmentId, currentPhase, handleServerEvent]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    const optimistic: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      phase: currentPhase,
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);

    try {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "message", content: text }));
      } else if (!agentAvailable) {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "system",
            content:
              "Coaching is unavailable right now. You can still add tasks manually in the panel on the right.",
            phase: currentPhase,
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  }

  const statusLabel: Record<ConnectionStatus, string> = {
    connecting: "Connecting…",
    connected: "Live",
    disconnected: "Disconnected",
    degraded: "Coaching unavailable",
  };

  const inputDisabled = connectionStatus === "connecting";

  return (
    <div className="coaching-chat">
      <div className="coaching-chat-header">
        <div className="phase-indicator">
          <span className="phase-indicator-label">Current phase</span>
          <strong>{formatPhase(currentPhase)}</strong>
        </div>
        <span
          className={`connection-status connection-${connectionStatus}`}
          title={
            connectionStatus === "degraded"
              ? "Set CURSOR_API_KEY on the API server to enable AI coaching"
              : undefined
          }
        >
          {statusLabel[connectionStatus]}
        </span>
      </div>

      <div className="message-list" ref={listRef} role="log" aria-live="polite">
        {messages.map((msg) => (
          <div key={msg.id} className={`message message-${msg.role}`}>
            <span className="message-role">
              {msg.role === "user" ? "You" : msg.role === "assistant" ? "Coach" : "System"}
            </span>
            <p>{msg.content}</p>
          </div>
        ))}
        {connectionStatus === "connecting" &&
          visibleChatMessages(messages).length <= 1 && (
          <p className="connecting-placeholder">Connecting to coaching session…</p>
        )}
        <div ref={endAnchorRef} className="message-list-end" aria-hidden="true" />
      </div>

      <form className="message-input-form" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            currentPhase === "NAME_CAPTURE"
              ? "Enter the name you'd like the coach to use…"
              : agentAvailable
                ? "Type your message…"
                : "Coaching unavailable — add tasks manually on the right"
          }
          disabled={inputDisabled}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!input.trim() || sending || inputDisabled}
        >
          Send
        </button>
      </form>
    </div>
  );
});
