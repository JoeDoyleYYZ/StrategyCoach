import { desc, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { learningHints } from "../db/schema.js";

export interface CreateLearningHintInput {
  userId: string;
  hintText: string;
  sourceAssessmentId?: string;
}

export class LearningHintRepository {
  async create(input: CreateLearningHintInput) {
    const db = getDb();
    const [row] = await db.insert(learningHints).values(input).returning();
    return row;
  }

  async listForUser(userId: string) {
    const db = getDb();
    return db
      .select()
      .from(learningHints)
      .where(eq(learningHints.userId, userId))
      .orderBy(desc(learningHints.createdAt));
  }
}
