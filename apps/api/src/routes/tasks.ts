import { TaskHorizonSchema, TaskSourceSchema } from "@strategy-coach/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createOrchestratorRunner } from "../agents/orchestrator/index.js";
import type { Env } from "../config.js";
import { requireAssessmentForUser } from "../middleware/auth.js";
import { dbTaskToRecord } from "../services/matrix.js";

const CreateTaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  source: TaskSourceSchema.optional(),
  horizon: TaskHorizonSchema,
});

const UpdateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  horizon: TaskHorizonSchema.optional(),
  strategicness: z.number().min(0).max(1).optional(),
  relevance: z.number().min(0).max(1).optional(),
});

export async function registerTaskRoutes(app: FastifyInstance, config: Env) {
  const orchestrator = createOrchestratorRunner({
    repos: app.repositories,
    apiKey: config.CURSOR_API_KEY ?? "",
    logger: {
      info: (payload, msg) => app.log.info(payload, msg),
      error: (payload, msg) => app.log.error(payload, msg),
    },
  });
  app.post<{ Params: { id: string } }>(
    "/assessments/:id/tasks",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );
      const body = CreateTaskSchema.parse(request.body);
      const task = await app.repositories.tasks.create({
        assessmentId: request.params.id,
        title: body.title,
        description: body.description,
        source: body.source,
        horizon: body.horizon,
      });

      void orchestrator
        .injectAggregatorNudge(request.params.id, request.userId)
        .catch((error: unknown) => {
          app.log.warn(
            { err: error, assessmentId: request.params.id },
            "aggregator nudge failed",
          );
        });

      return dbTaskToRecord(task);
    },
  );

  app.patch<{ Params: { id: string; taskId: string } }>(
    "/assessments/:id/tasks/:taskId",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );
      const existing = await app.repositories.tasks.getById(request.params.taskId);
      if (!existing || existing.assessmentId !== request.params.id) {
        throw Object.assign(new Error("Task not found"), { statusCode: 404 });
      }

      const body = UpdateTaskSchema.parse(request.body);
      const task = await app.repositories.tasks.update(request.params.taskId, body);
      if (!task) {
        throw Object.assign(new Error("Task not found"), { statusCode: 404 });
      }
      return dbTaskToRecord(task);
    },
  );

  app.delete<{ Params: { id: string; taskId: string } }>(
    "/assessments/:id/tasks/:taskId",
    async (request, reply) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );
      const existing = await app.repositories.tasks.getById(request.params.taskId);
      if (!existing || existing.assessmentId !== request.params.id) {
        throw Object.assign(new Error("Task not found"), { statusCode: 404 });
      }
      await app.repositories.tasks.delete(request.params.taskId);
      reply.status(204).send();
    },
  );
}
