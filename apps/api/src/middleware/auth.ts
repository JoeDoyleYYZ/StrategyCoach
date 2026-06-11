/**
 * Auth middleware (Wave 1 dev + Wave 4 production stub)
 *
 * **Production path** (`DEV_AUTH_BYPASS=false`):
 *   - Validates `sc_session` HttpOnly cookie signed with SESSION_SECRET (HMAC-SHA256).
 *   - Set via `POST /auth/dev` (pilot staging) or future OAuth/magic-link handler.
 *   - Rotate SESSION_SECRET to invalidate all sessions.
 *
 * **Dev bypass** (`DEV_AUTH_BYPASS=true`, local .env.example default):
 *   1. `X-Dev-User-Id: <uuid>` — act as that user (must exist in DB)
 *   2. Else resolve DEV_AUTH_USER_EMAIL, creating the user on first request.
 *   3. `Authorization: Bearer {"userId":"<uuid>"}` — JSON bearer (dev only).
 *
 * See README.md § Authentication and docs/deploy.md for staging setup.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Env } from "../config.js";
import { parseSessionCookie, verifySessionCookie } from "./session.js";

declare module "fastify" {
  interface FastifyRequest {
    userId: string;
  }
}

function tryParseDevBearerToken(authHeader: string | undefined): string | undefined {
  if (!authHeader?.startsWith("Bearer ")) {
    return undefined;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  try {
    const json = JSON.parse(token) as { userId?: string };
    return json.userId;
  } catch {
    return undefined;
  }
}

function isPublicPath(url: string): boolean {
  const path = url.split("?")[0] ?? url;
  return path === "/health" || path === "/auth/dev";
}

export async function registerAuth(app: FastifyInstance, config: Env) {
  app.decorateRequest("userId", "");

  app.addHook("onRequest", async (request: FastifyRequest, reply: FastifyReply) => {
    if (isPublicPath(request.url)) {
      return;
    }

    if (!config.DEV_AUTH_BYPASS) {
      const sessionUserId = verifySessionCookie(
        parseSessionCookie(request.headers.cookie),
        config.SESSION_SECRET,
      );
      if (sessionUserId) {
        const user = await app.repositories.users.getById(sessionUserId);
        if (!user) {
          reply.status(401).send({ error: "Invalid session", statusCode: 401 });
          return;
        }
        request.userId = user.id;
        return;
      }
      reply.status(401).send({
        error: "Sign in required. Use magic link or OAuth when configured.",
        statusCode: 401,
      });
      return;
    }

    const bearerUserId = tryParseDevBearerToken(request.headers.authorization);
    if (bearerUserId) {
      const user = await app.repositories.users.getById(bearerUserId);
      if (!user) {
        reply.status(401).send({ error: "Unknown user", statusCode: 401 });
        return;
      }
      request.userId = user.id;
      return;
    }

    const devUserId = request.headers["x-dev-user-id"];
    if (typeof devUserId === "string" && devUserId.length > 0) {
      const user = await app.repositories.users.getById(devUserId);
      if (!user) {
        reply.status(401).send({ error: "Unknown X-Dev-User-Id", statusCode: 401 });
        return;
      }
      request.userId = user.id;
      return;
    }

    let user = await app.repositories.users.getByEmail(config.DEV_AUTH_USER_EMAIL);
    if (!user) {
      user = await app.repositories.users.create(config.DEV_AUTH_USER_EMAIL);
    }
    request.userId = user.id;
  });
}

export function httpError(statusCode: number, message: string): Error & { statusCode: number } {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

export async function requireAssessmentForUser(
  repos: FastifyInstance["repositories"],
  assessmentId: string,
  userId: string,
) {
  const assessment = await repos.assessments.getById(assessmentId);
  if (!assessment) {
    throw httpError(404, "Assessment not found");
  }
  if (assessment.userId !== userId) {
    throw httpError(403, "Forbidden");
  }
  return assessment;
}
