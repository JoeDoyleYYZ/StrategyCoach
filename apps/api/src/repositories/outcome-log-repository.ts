import { eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { outcomeLogs, recommendations } from "../db/schema.js";

export interface CreateOutcomeLogInput {
  recommendationId: string;
  status: "offloaded" | "automated" | "ignored" | "in_progress" | "completed";
  notes?: string;
}

export class OutcomeLogRepository {
  async create(input: CreateOutcomeLogInput) {
    const db = getDb();
    const [row] = await db.insert(outcomeLogs).values(input).returning();
    return row;
  }

  async listByRecommendation(recommendationId: string) {
    const db = getDb();
    return db
      .select()
      .from(outcomeLogs)
      .where(eq(outcomeLogs.recommendationId, recommendationId));
  }

  async listByAssessment(assessmentId: string) {
    const db = getDb();
    return db
      .select({ outcome: outcomeLogs })
      .from(outcomeLogs)
      .innerJoin(
        recommendations,
        eq(outcomeLogs.recommendationId, recommendations.id),
      )
      .where(eq(recommendations.assessmentId, assessmentId))
      .then((rows) => rows.map((r) => r.outcome));
  }
}
