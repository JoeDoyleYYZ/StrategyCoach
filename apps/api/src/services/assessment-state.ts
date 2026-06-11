import type { AssessmentState } from "@strategy-coach/shared";
import { isUserVisibleChatMessage } from "@strategy-coach/shared";
import {
  mapDbOutcome,
  mapDbRecommendation,
} from "../agents/feedback/persistence.js";
import type { Repositories } from "../repositories/index.js";
import { buildMatrixPayload, dbTaskToRecord } from "./matrix.js";

export interface LoadAssessmentStateOptions {
  includeMessages?: boolean;
}

export async function loadAssessmentState(
  repos: Repositories,
  assessmentId: string,
  options: LoadAssessmentStateOptions = {},
): Promise<AssessmentState | null> {
  const assessment = await repos.assessments.getById(assessmentId);
  if (!assessment) {
    return null;
  }

  const context = await repos.assessments.getContext(assessmentId);
  const tasks = await repos.tasks.listByAssessment(assessmentId);
  const matrix = buildMatrixPayload(tasks);
  const recommendationRows =
    await repos.recommendations.listByAssessment(assessmentId);
  const outcomeRows = await repos.outcomeLogs.listByAssessment(assessmentId);

  const messages = options.includeMessages
    ? (await repos.chatMessages.listByAssessment(assessmentId))
        .filter((row) => isUserVisibleChatMessage(row.role))
        .map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        phase: row.phase,
        createdAt: row.createdAt.toISOString(),
        metadata: row.metadata ?? undefined,
      }))
    : undefined;

  return {
    id: assessment.id,
    userId: assessment.userId,
    quarterLabel: assessment.quarterLabel,
    status: assessment.status,
    currentPhase: assessment.currentPhase,
    agentId: assessment.agentId ?? undefined,
    context: {
      userName: context?.userName ?? undefined,
      role: context?.role ?? undefined,
      seniorityLevel: context?.seniorityLevel ?? undefined,
      quarterlyPriorities: context?.quarterlyPriorities ?? undefined,
    },
    tasks: tasks.map(dbTaskToRecord),
    matrix,
    recommendations: recommendationRows.map(mapDbRecommendation),
    outcomes: outcomeRows.map(mapDbOutcome),
    messages,
    createdAt: assessment.createdAt.toISOString(),
    updatedAt: assessment.updatedAt.toISOString(),
    completedAt: assessment.completedAt?.toISOString() ?? null,
  };
}
