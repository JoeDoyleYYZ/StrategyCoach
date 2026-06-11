import type { OutcomeLog, Recommendation } from "@strategy-coach/shared";
import type { Repositories } from "../../repositories/index.js";
import type {
  OutcomeEntry,
  RecommendationDraft,
} from "./schemas.js";

/** Input contract for Integration after Coaching RECOMMENDATIONS phase. */
export interface PersistRecommendationsInput {
  assessmentId: string;
  recommendations: RecommendationDraft[];
}

export interface PersistOutcomesInput {
  assessmentId: string;
  userId: string;
  outcomes: OutcomeEntry[];
  learningHints?: string[];
}

export async function persistRecommendations(
  repos: Repositories,
  input: PersistRecommendationsInput,
): Promise<Recommendation[]> {
  const persisted: Recommendation[] = [];

  for (const draft of input.recommendations) {
    const row = await repos.recommendations.create({
      assessmentId: input.assessmentId,
      taskId: draft.taskId,
      type: draft.type,
      body: draft.body,
    });
    persisted.push(mapDbRecommendation(row));
  }

  return persisted;
}

export async function persistOutcomes(
  repos: Repositories,
  input: PersistOutcomesInput,
): Promise<OutcomeLog[]> {
  const assessmentRecs = await repos.recommendations.listByAssessment(
    input.assessmentId,
  );
  const recIds = new Set(assessmentRecs.map((r) => r.id));

  for (const outcome of input.outcomes) {
    if (!recIds.has(outcome.recommendationId)) {
      throw Object.assign(
        new Error(`Recommendation ${outcome.recommendationId} not found for assessment`),
        { statusCode: 400 },
      );
    }
  }

  const persisted: OutcomeLog[] = [];
  for (const outcome of input.outcomes) {
    const row = await repos.outcomeLogs.create({
      recommendationId: outcome.recommendationId,
      status: outcome.status,
      notes: outcome.notes,
    });
    persisted.push(mapDbOutcome(row));
  }

  if (input.learningHints?.length) {
    await persistLearningHints(
      repos,
      input.userId,
      input.learningHints,
      input.assessmentId,
    );
  }

  return persisted;
}

export async function persistLearningHints(
  repos: Repositories,
  userId: string,
  hints: string[],
  sourceAssessmentId?: string,
): Promise<void> {
  for (const hintText of hints) {
    const trimmed = hintText.trim();
    if (trimmed.length > 0) {
      await repos.learningHints.create({
        userId,
        hintText: trimmed,
        sourceAssessmentId,
      });
    }
  }
}

function mapDbRecommendation(row: {
  id: string;
  assessmentId: string;
  taskId: string;
  type: "delegate" | "automate" | "focus" | "defer";
  body: string;
  createdAt: Date;
}): Recommendation {
  return {
    id: row.id,
    assessmentId: row.assessmentId,
    taskId: row.taskId,
    type: row.type,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapDbOutcome(row: {
  id: string;
  recommendationId: string;
  status: "offloaded" | "automated" | "ignored" | "in_progress" | "completed";
  notes: string | null;
  createdAt: Date;
}): OutcomeLog {
  return {
    id: row.id,
    recommendationId: row.recommendationId,
    status: row.status,
    notes: row.notes ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

export { mapDbRecommendation, mapDbOutcome };
