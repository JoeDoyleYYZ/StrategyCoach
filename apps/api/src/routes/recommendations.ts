import type { FastifyInstance } from "fastify";
import { mapDbRecommendation } from "../agents/feedback/persistence.js";
import { requireAssessmentForUser } from "../middleware/auth.js";

export async function registerRecommendationRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>(
    "/assessments/:id/recommendations",
    async (request) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );

      const rows = await app.repositories.recommendations.listByAssessment(
        request.params.id,
      );

      return {
        recommendations: rows.map(mapDbRecommendation),
      };
    },
  );
}
