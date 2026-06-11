import { OutcomeStatusSchema } from "@strategy-coach/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  mapDbOutcome,
  persistOutcomes,
} from "../agents/feedback/persistence.js";
import { requireAssessmentForUser } from "../middleware/auth.js";

const CreateOutcomesBodySchema = z.object({
  outcomes: z
    .array(
      z.object({
        recommendationId: z.string().uuid(),
        status: OutcomeStatusSchema,
        notes: z.string().optional(),
      }),
    )
    .min(1),
  learningHints: z.array(z.string().trim().min(1)).optional(),
});

export async function registerOutcomeRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/assessments/:id/outcomes",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );

      const body = CreateOutcomesBodySchema.parse(request.body);
      const persisted = await persistOutcomes(app.repositories, {
        assessmentId: request.params.id,
        userId: request.userId,
        outcomes: body.outcomes,
        learningHints: body.learningHints,
      });

      return {
        outcomes: persisted,
      };
    },
  );

  app.get<{ Params: { id: string } }>(
    "/assessments/:id/outcomes",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );

      const rows = await app.repositories.outcomeLogs.listByAssessment(
        request.params.id,
      );

      return {
        outcomes: rows.map(mapDbOutcome),
      };
    },
  );
}
