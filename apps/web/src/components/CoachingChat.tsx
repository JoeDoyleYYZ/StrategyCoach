import { useCallback, useEffect, useRef, useState } from "react";
import type { AssessmentPhase, ChatMessage } from "@strategy-coach/shared";
import { api, getWebSocketUrl } from "../api/client";
import { formatPhase } from "../utils/phaseLabels";

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "polling";

interface CoachingChatProps {
  assessmentId: string;
  currentPhase: AssessmentPhase;
  initialMessages?: ChatMessage[];
  onPhaseChange?: (phase: AssessmentPhase) => void;
}

const NAME_CAPTURE_GREETING: ChatMessage = {
  id: "welcome-name-capture",
  role: "assistant",
  content:
    "Welcome to StrategyCoach. What name would you like me to use throughout our conversation?",
  phase: "NAME_CAPTURE",
};

export function CoachingChat({
  assessmentId,
  currentPhase,
  initialMessages = [],
  onPhaseChange,
}: CoachingChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    if (messages.length === 0 && currentPhase === "NAME_CAPTURE") {
      setMessages([NAME_CAPTURE_GREETING]);
    }
  }, [messages.length, currentPhase]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const pollMessages = useCallback(async () => {
    try {
      const state = await api.getAssessment(assessmentId);
      if (state.messages?.length) {
        setMessages(state.messages);
      }
      if (state.currentPhase !== currentPhase) {
        onPhaseChange?.(state.currentPhase);
      }
    } catch {
      /* polling fallback — API may not be ready */
    }
  }, [assessmentId, currentPhase, onPhaseChange]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let wasConnected = false;

    function startPolling() {
      setConnectionStatus("polling");
      void pollMessages();
      pollTimer = setInterval(pollMessages, 5000);
    }

    setConnectionStatus("connecting");

    try {
      const ws = new WebSocket(getWebSocketUrl(assessmentId));
      wsRef.current = ws;

      ws.onopen = () => {
        if (!cancelled) {
          wasConnected = true;
          setConnectionStatus("connected");
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string) as {
            type?: string;
            message?: ChatMessage;
            phase?: AssessmentPhase;
            token?: string;
          };

          if (data.type === "message" && data.message) {
            setMessages((prev) => {
              const exists = prev.some((m) => m.id === data.message!.id);
              return exists ? prev : [...prev, data.message!];
            });
          } else if (data.type === "phase" && data.phase) {
            onPhaseChange?.(data.phase);
          } else if (data.type === "token" && data.token) {
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last?.role === "assistant") {
                return [
                  ...prev.slice(0, -1),
                  { ...last, content: last.content + data.token },
                ];
              }
              return prev;
            });
          }
        } catch {
          /* ignore malformed frames */
        }
      };

      ws.onerror = () => {
        if (!cancelled && !wasConnected) startPolling();
      };

      ws.onclose = () => {
        if (cancelled) return;
        if (wasConnected) {
          setConnectionStatus("disconnected");
        } else {
          startPolling();
        }
      };
    } catch {
      startPolling();
    }

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [assessmentId, pollMessages, onPhaseChange]);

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
        wsRef.current.send(JSON.stringify({ type: "user_message", content: text }));
      } else {
        await pollMessages();
      }
    } finally {
      setSending(false);
    }
  }

  const statusLabel: Record<ConnectionStatus, string> = {
    connecting: "Connecting…",
    connected: "Live",
    disconnected: "Disconnected",
    polling: "REST fallback",
  };

  return (
    <div className="coaching-chat">
      <div className="coaching-chat-header">
        <div className="phase-indicator">
          <span className="phase-indicator-label">Current phase</span>
          <strong>{formatPhase(currentPhase)}</strong>
        </div>
        <span
          className={`connection-status connection-${connectionStatus}`}
          title="WebSocket wiring completes in Integration Wave 3"
        >
          {statusLabel[connectionStatus]}
        </span>
      </div>

      <div className="message-list" ref={listRef}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`message message-${msg.role}`}
          >
            <span className="message-role">
              {msg.role === "user" ? "You" : msg.role === "assistant" ? "Coach" : "System"}
            </span>
            <p>{msg.content}</p>
          </div>
        ))}
        {connectionStatus === "connecting" && messages.length === 0 && (
          <p className="connecting-placeholder">Connecting to coaching session…</p>
        )}
      </div>

      <form className="message-input-form" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            currentPhase === "NAME_CAPTURE"
              ? "Enter the name you'd like the coach to use…"
              : "Type your message…"
          }
          disabled={connectionStatus === "connecting"}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!input.trim() || sending || connectionStatus === "connecting"}
        >
          Send
        </button>
      </form>
    </div>
  );
}
