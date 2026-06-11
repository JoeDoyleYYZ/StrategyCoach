import type { FastifyInstance, FastifyRequest } from "fastify";
import type { WebSocket } from "@fastify/websocket";
import { z } from "zod";
import { isUserVisibleChatMessage } from "@strategy-coach/shared";
import {
  AGENT_NOT_CONFIGURED_MESSAGE,
  isAgentConfigured,
  toUserFacingAgentError,
} from "../agents/agent-retry.js";
import { createOrchestratorRunner } from "../agents/orchestrator/index.js";
import type { Env } from "../config.js";
import { requireAssessmentForUser } from "../middleware/auth.js";
import { createWsMessageLimiter } from "../middleware/rate-limit.js";
import { parseSessionCookie, verifySessionCookie } from "../middleware/session.js";
import { loadAssessmentState } from "../services/assessment-state.js";

const ClientMessageSchema = z.object({
  type: z.literal("message"),
  content: z.string().min(1),
});

type OutboundMessage =
  | {
      type: "connected";
      phase: string;
      status: string;
      agentId?: string;
      agentAvailable: boolean;
      messages: Array<{
        id: string;
        role: string;
        content: string;
        phase: string;
        createdAt: string;
        metadata?: { promptVersion?: string; runId?: string };
      }>;
    }
  | { type: "token"; text: string }
  | {
      type: "assistant_done";
      content: string;
      phase: string;
      runId?: string;
      phaseTransitioned: boolean;
      previousPhase?: string;
    }
  | { type: "phase_transition"; from: string; to: string }
  | { type: "matrix_ready"; matrix: unknown }
  | { type: "error"; message: string };

function rawMessageToString(raw: Buffer | ArrayBuffer | Buffer[]): string {
  if (typeof raw === "string") {
    return raw;
  }
  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString("utf8");
  }
  if (Buffer.isBuffer(raw)) {
    return raw.toString("utf8");
  }
  return Buffer.from(new Uint8Array(raw)).toString("utf8");
}

function mapVisibleMessages(
  messages: Array<{
    id: string;
    role: string;
    content: string;
    phase: string;
    createdAt?: string;
    metadata?: { promptVersion?: string; runId?: string };
  }>,
) {
  return messages
    .filter((message) => isUserVisibleChatMessage(message.role))
    .map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      phase: message.phase,
      createdAt: message.createdAt ?? new Date().toISOString(),
      metadata: message.metadata,
    }));
}

function sendJson(socket: WebSocket, message: OutboundMessage): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

async function resolveWsUserId(
  request: FastifyRequest,
  config: Env,
  repos: FastifyInstance["repositories"],
): Promise<string | null> {
  const query = request.query as { devUserId?: string; token?: string };

  if (query.token) {
    try {
      const json = JSON.parse(query.token) as { userId?: string };
      if (json.userId) {
        const user = await repos.users.getById(json.userId);
        return user?.id ?? null;
      }
    } catch {
      return null;
    }
  }

  if (typeof query.devUserId === "string" && query.devUserId.length > 0) {
    const user = await repos.users.getById(query.devUserId);
    return user?.id ?? null;
  }

  const headerUserId = request.headers["x-dev-user-id"];
  if (typeof headerUserId === "string" && headerUserId.length > 0) {
    const user = await repos.users.getById(headerUserId);
    return user?.id ?? null;
  }

  if (config.DEV_AUTH_BYPASS) {
    let user = await repos.users.getByEmail(config.DEV_AUTH_USER_EMAIL);
    if (!user) {
      user = await repos.users.create(config.DEV_AUTH_USER_EMAIL);
    }
    return user.id;
  }

  const sessionUserId = verifySessionCookie(
    parseSessionCookie(request.headers.cookie),
    config.SESSION_SECRET,
  );
  if (sessionUserId) {
    const user = await repos.users.getById(sessionUserId);
    return user?.id ?? null;
  }

  return null;
}

export async function registerChatRoutes(app: FastifyInstance, config: Env) {
  app.get<{ Params: { id: string } }>(
    "/assessments/:id/chat",
    { websocket: true },
    async (socket, request) => {
      const assessmentId = request.params.id;
      const userId = await resolveWsUserId(request, config, app.repositories);

      if (!userId) {
        sendJson(socket, { type: "error", message: "Unauthorized" });
        socket.close(4401, "Unauthorized");
        return;
      }

      try {
        await requireAssessmentForUser(app.repositories, assessmentId, userId);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Forbidden";
        sendJson(socket, { type: "error", message });
        socket.close(4403, message);
        return;
      }

      if (!isAgentConfigured(config.CURSOR_API_KEY)) {
        const bootstrap = await createOrchestratorRunner({
          repos: app.repositories,
          apiKey: "",
          logger: {
            info: (payload, msg) => app.log.info(payload, msg),
            error: (payload, msg) => app.log.error(payload, msg),
          },
        }).bootstrapSession(assessmentId, userId);

        const state = await loadAssessmentState(app.repositories, assessmentId, {
          includeMessages: true,
        });

        sendJson(socket, {
          type: "connected",
          phase: bootstrap.phase,
          status: state?.status ?? "IN_PROGRESS",
          agentAvailable: false,
          messages: mapVisibleMessages(state?.messages ?? []),
        });

        socket.on("message", (raw: Buffer | ArrayBuffer | Buffer[]) => {
          sendJson(socket, {
            type: "assistant_done",
            content: AGENT_NOT_CONFIGURED_MESSAGE,
            phase: bootstrap.phase,
            phaseTransitioned: false,
          });
        });
        return;
      }

      const messageLimiter = createWsMessageLimiter(config.WS_MESSAGE_RATE_LIMIT);

      const orchestrator = createOrchestratorRunner({
        repos: app.repositories,
        apiKey: config.CURSOR_API_KEY ?? "",
        logger: {
          info: (payload, msg) => app.log.info(payload, msg),
          error: (payload, msg) => app.log.error(payload, msg),
        },
      });

      const bootstrap = await orchestrator.bootstrapSession(assessmentId, userId);
      const state = await loadAssessmentState(app.repositories, assessmentId, {
        includeMessages: true,
      });

      sendJson(socket, {
        type: "connected",
        phase: bootstrap.phase,
        status: state?.status ?? "IN_PROGRESS",
        agentId: bootstrap.agentId,
        agentAvailable: true,
        messages: mapVisibleMessages(state?.messages ?? []),
      });

      socket.on("message", (raw: Buffer | ArrayBuffer | Buffer[]) => {
        if (!messageLimiter.tryConsume()) {
          sendJson(socket, {
            type: "error",
            message: "Too many messages. Please wait a moment before sending again.",
          });
          return;
        }
        void handleClientMessage(
          socket,
          orchestrator,
          assessmentId,
          userId,
          config,
          rawMessageToString(raw),
        );
      });
    },
  );
}

async function handleClientMessage(
  socket: WebSocket,
  orchestrator: ReturnType<typeof createOrchestratorRunner>,
  assessmentId: string,
  userId: string,
  config: Env,
  raw: string,
): Promise<void> {
  let parsed: z.infer<typeof ClientMessageSchema>;
  try {
    parsed = ClientMessageSchema.parse(JSON.parse(raw));
  } catch {
    sendJson(socket, { type: "error", message: "Invalid message format" });
    return;
  }

  try {
    const result = await orchestrator.handleUserMessage({
      assessmentId,
      userId,
      userMessage: parsed.content,
      onToken: (text) => sendJson(socket, { type: "token", text }),
    });

    sendJson(socket, {
      type: "assistant_done",
      content: result.assistantText,
      phase: result.phase,
      runId: result.runId,
      phaseTransitioned: result.phaseTransitioned,
      previousPhase: result.previousPhase,
    });

    if (result.phaseTransitioned && result.previousPhase) {
      sendJson(socket, {
        type: "phase_transition",
        from: result.previousPhase,
        to: result.phase,
      });
    }

    if (result.followUpAssistantText) {
      sendJson(socket, {
        type: "assistant_done",
        content: result.followUpAssistantText,
        phase: result.phase,
        runId: result.runId,
        phaseTransitioned: false,
      });
    }

    if (result.matrix) {
      sendJson(socket, { type: "matrix_ready", matrix: result.matrix });
    }
  } catch (error) {
    const message = toUserFacingAgentError(
      error,
      isAgentConfigured(config.CURSOR_API_KEY),
    );
    sendJson(socket, { type: "error", message });
  }
}
