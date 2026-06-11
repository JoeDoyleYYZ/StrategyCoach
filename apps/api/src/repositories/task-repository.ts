import { eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { tasks, type Task } from "../db/schema.js";

export interface CreateTaskInput {
  assessmentId: string;
  title: string;
  description?: string;
  source?: "manual" | "calendar" | "slack" | "email";
  horizon?: "short" | "medium" | "long" | "very_long";
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  horizon?: "short" | "medium" | "long" | "very_long";
  strategicness?: number;
  relevance?: number;
}

export class TaskRepository {
  async create(input: CreateTaskInput): Promise<Task> {
    const db = getDb();
    const [row] = await db
      .insert(tasks)
      .values({
        assessmentId: input.assessmentId,
        title: input.title,
        description: input.description,
        source: input.source ?? "manual",
        ...(input.horizon ? { horizon: input.horizon } : {}),
      })
      .returning();
    return row;
  }

  async getById(id: string): Promise<Task | undefined> {
    const db = getDb();
    const [row] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    return row;
  }

  async listByAssessment(assessmentId: string): Promise<Task[]> {
    const db = getDb();
    return db.select().from(tasks).where(eq(tasks.assessmentId, assessmentId));
  }

  async update(id: string, input: UpdateTaskInput): Promise<Task | undefined> {
    const db = getDb();
    const [row] = await db
      .update(tasks)
      .set({
        ...input,
        strategicness:
          input.strategicness !== undefined
            ? String(input.strategicness)
            : undefined,
        relevance:
          input.relevance !== undefined ? String(input.relevance) : undefined,
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, id))
      .returning();
    return row;
  }

  async updateMatrixCoords(
    id: string,
    matrixX: number,
    matrixY: number,
    userAdjusted = true,
  ): Promise<Task | undefined> {
    const db = getDb();
    const [row] = await db
      .update(tasks)
      .set({
        matrixX: String(matrixX),
        matrixY: String(matrixY),
        userAdjusted,
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, id))
      .returning();
    return row;
  }

  async delete(id: string): Promise<void> {
    const db = getDb();
    await db.delete(tasks).where(eq(tasks.id, id));
  }
}
