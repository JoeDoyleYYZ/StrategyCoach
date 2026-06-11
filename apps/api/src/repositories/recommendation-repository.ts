import { eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { recommendations } from "../db/schema.js";

export interface CreateRecommendationInput {
  assessmentId: string;
  taskId: string;
  type: "delegate" | "automate" | "focus" | "defer";
  body: string;
}

export class RecommendationRepository {
  async create(input: CreateRecommendationInput) {
    const db = getDb();
    const [row] = await db.insert(recommendations).values(input).returning();
    return row;
  }

  async listByAssessment(assessmentId: string) {
    const db = getDb();
    return db
      .select()
      .from(recommendations)
      .where(eq(recommendations.assessmentId, assessmentId));
  }
}
