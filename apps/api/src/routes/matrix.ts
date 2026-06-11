import { MatrixAdjustRequestSchema } from "@strategy-coach/shared";
import type { FastifyInstance } from "fastify";
import { requireAssessmentForUser } from "../middleware/auth.js";
import { buildMatrixPayload, clamp01 } from "../services/matrix.js";

function parseStoredCoord(value: string | null | undefined): number | undefined {
  if (value == null) {
    return undefined;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export async function registerMatrixRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>(
    "/assessments/:id/matrix",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );
      const tasks = await app.repositories.tasks.listByAssessment(request.params.id);
      return buildMatrixPayload(tasks);
    },
  );

  app.post<{ Params: { id: string } }>(
    "/assessments/:id/matrix/adjust",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );

      const body = MatrixAdjustRequestSchema.parse(request.body);
      const task = await app.repositories.tasks.getById(body.taskId);
      if (!task || task.assessmentId !== request.params.id) {
        throw Object.assign(new Error("Task not found"), { statusCode: 404 });
      }

      const xBefore = parseStoredCoord(task.matrixX);
      const yBefore = parseStoredCoord(task.matrixY);
      const xAfter = clamp01(body.x);
      const yAfter = clamp01(body.y);

      await app.repositories.matrixAdjustments.append({
        taskId: body.taskId,
        assessmentId: request.params.id,
        matrixXBefore: xBefore,
        matrixYBefore: yBefore,
        matrixXAfter: xAfter,
        matrixYAfter: yAfter,
        source: body.source,
      });

      await app.repositories.tasks.updateMatrixCoords(
        body.taskId,
        xAfter,
        yAfter,
        true,
      );

      const tasks = await app.repositories.tasks.listByAssessment(request.params.id);
      return buildMatrixPayload(tasks);
    },
  );
}
