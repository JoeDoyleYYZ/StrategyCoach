import {
  AssessmentPhaseSchema,
  AssessmentStatusSchema,
} from "@strategy-coach/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAssessmentForUser } from "../middleware/auth.js";
import { loadAssessmentState } from "../services/assessment-state.js";
import { buildLearningContext } from "../services/learning-context.js";

const CreateAssessmentSchema = z.object({
  quarterLabel: z.string().min(1).max(20),
});

const PatchAssessmentSchema = z.object({
  currentPhase: AssessmentPhaseSchema.optional(),
  status: AssessmentStatusSchema.optional(),
});

export async function registerAssessmentRoutes(app: FastifyInstance) {
  app.post("/assessments", async (request) => {
    const body = CreateAssessmentSchema.parse(request.body);
    const assessment = await app.repositories.assessments.create(
      request.userId,
      body.quarterLabel,
    );

    const learningContext = await buildLearningContext(
      app.repositories,
      request.userId,
    );
    if (learningContext.promptBlock) {
      await app.repositories.chatMessages.append({
        assessmentId: assessment.id,
        role: "system",
        content: learningContext.promptBlock,
        phase: "NOT_STARTED",
        metadata: { promptVersion: "learning-context" },
      });
    }

    return {
      id: assessment.id,
      userId: assessment.userId,
      quarterLabel: assessment.quarterLabel,
      status: assessment.status,
      currentPhase: assessment.currentPhase,
      createdAt: assessment.createdAt.toISOString(),
      updatedAt: assessment.updatedAt.toISOString(),
    };
  });

  app.get("/assessments", async (request) => {
    const rows = await app.repositories.assessments.listByUser(request.userId);
    return rows.map((a) => ({
      id: a.id,
      userId: a.userId,
      quarterLabel: a.quarterLabel,
      status: a.status,
      currentPhase: a.currentPhase,
      agentId: a.agentId ?? undefined,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      completedAt: a.completedAt?.toISOString() ?? null,
    }));
  });

  app.get<{ Params: { id: string } }>("/assessments/:id", async (request) => {
    await requireAssessmentForUser(
      app.repositories,
      request.params.id,
      request.userId,
    );
    const state = await loadAssessmentState(app.repositories, request.params.id, {
      includeMessages: true,
    });
    if (!state) {
      throw Object.assign(new Error("Assessment not found"), { statusCode: 404 });
    }
    return state;
  });

  app.get<{ Params: { id: string } }>(
    "/assessments/:id/export",
    async (request, reply) => {
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );
      const state = await loadAssessmentState(app.repositories, request.params.id, {
        includeMessages: true,
      });
      if (!state) {
        throw Object.assign(new Error("Assessment not found"), { statusCode: 404 });
      }
      const filename = `assessment-${state.quarterLabel.replace(/[^a-zA-Z0-9-_]/g, "_")}-${state.id}.json`;
      reply.header("Content-Type", "application/json; charset=utf-8");
      reply.header("Content-Disposition", `attachment; filename="${filename}"`);
      return state;
    },
  );

  app.patch<{ Params: { id: string } }>(
    "/assessments/:id",
    async (request) => {
      const body = PatchAssessmentSchema.parse(request.body);
      await requireAssessmentForUser(
        app.repositories,
        request.params.id,
        request.userId,
      );

      let assessment = await app.repositories.assessments.getById(request.params.id);
      if (!assessment) {
        throw Object.assign(new Error("Assessment not found"), { statusCode: 404 });
      }

      if (body.currentPhase) {
        assessment =
          (await app.repositories.assessments.updatePhase(
            request.params.id,
            body.currentPhase,
          )) ?? assessment;
      }

      if (body.status) {
        const completedAt =
          body.status === "COMPLETE" ? new Date() : body.status === "IN_PROGRESS" ? null : undefined;
        assessment =
          (await app.repositories.assessments.updateStatus(
            request.params.id,
            body.status,
            completedAt,
          )) ?? assessment;
      }

      return {
        id: assessment.id,
        userId: assessment.userId,
        quarterLabel: assessment.quarterLabel,
        status: assessment.status,
        currentPhase: assessment.currentPhase,
        agentId: assessment.agentId ?? undefined,
        createdAt: assessment.createdAt.toISOString(),
        updatedAt: assessment.updatedAt.toISOString(),
        completedAt: assessment.completedAt?.toISOString() ?? null,
      };
    },
  );
}
