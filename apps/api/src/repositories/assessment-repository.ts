import { and, desc, eq } from "drizzle-orm";
import type { AssessmentPhase, AssessmentStatus } from "@strategy-coach/shared";
import { getDb } from "../db/client.js";
import {
  assessmentContext,
  assessments,
  type Assessment,
} from "../db/schema.js";

export class AssessmentRepository {
  async create(userId: string, quarterLabel: string): Promise<Assessment> {
    const db = getDb();
    const [assessment] = await db
      .insert(assessments)
      .values({
        userId,
        quarterLabel,
        status: "NOT_STARTED",
        currentPhase: "NOT_STARTED",
      })
      .returning();

    await db.insert(assessmentContext).values({
      assessmentId: assessment.id,
      quarterlyPriorities: [],
    });

    return assessment;
  }

  async getById(id: string): Promise<Assessment | undefined> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(assessments)
      .where(eq(assessments.id, id))
      .limit(1);
    return row;
  }

  async listByUser(userId: string): Promise<Assessment[]> {
    const db = getDb();
    return db
      .select()
      .from(assessments)
      .where(eq(assessments.userId, userId))
      .orderBy(desc(assessments.createdAt));
  }

  async updatePhase(
    id: string,
    currentPhase: AssessmentPhase,
  ): Promise<Assessment | undefined> {
    const db = getDb();
    const [row] = await db
      .update(assessments)
      .set({ currentPhase, updatedAt: new Date() })
      .where(eq(assessments.id, id))
      .returning();
    return row;
  }

  async updateStatus(
    id: string,
    status: AssessmentStatus,
    completedAt?: Date | null,
  ): Promise<Assessment | undefined> {
    const db = getDb();
    const [row] = await db
      .update(assessments)
      .set({
        status,
        completedAt: completedAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(assessments.id, id))
      .returning();
    return row;
  }

  async setAgentId(id: string, agentId: string): Promise<Assessment | undefined> {
    const db = getDb();
    const [row] = await db
      .update(assessments)
      .set({ agentId, updatedAt: new Date() })
      .where(eq(assessments.id, id))
      .returning();
    return row;
  }

  async getByUserAndQuarter(
    userId: string,
    quarterLabel: string,
  ): Promise<Assessment | undefined> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(assessments)
      .where(
        and(eq(assessments.userId, userId), eq(assessments.quarterLabel, quarterLabel)),
      )
      .limit(1);
    return row;
  }

  async getContext(assessmentId: string) {
    const db = getDb();
    const [row] = await db
      .select()
      .from(assessmentContext)
      .where(eq(assessmentContext.assessmentId, assessmentId))
      .limit(1);
    return row;
  }

  async delete(id: string): Promise<boolean> {
    const db = getDb();
    const deleted = await db
      .delete(assessments)
      .where(eq(assessments.id, id))
      .returning({ id: assessments.id });
    return deleted.length > 0;
  }
}
