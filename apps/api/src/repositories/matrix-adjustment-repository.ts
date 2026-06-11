import { asc, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { matrixAdjustments } from "../db/schema.js";

export interface AppendMatrixAdjustmentInput {
  taskId: string;
  assessmentId: string;
  matrixXBefore?: number | null;
  matrixYBefore?: number | null;
  matrixXAfter: number;
  matrixYAfter: number;
  source?: "drag" | "chat" | "agent";
}

export class MatrixAdjustmentRepository {
  async append(input: AppendMatrixAdjustmentInput) {
    const db = getDb();
    const [row] = await db
      .insert(matrixAdjustments)
      .values({
        taskId: input.taskId,
        assessmentId: input.assessmentId,
        matrixXBefore:
          input.matrixXBefore != null ? String(input.matrixXBefore) : null,
        matrixYBefore:
          input.matrixYBefore != null ? String(input.matrixYBefore) : null,
        matrixXAfter: String(input.matrixXAfter),
        matrixYAfter: String(input.matrixYAfter),
        source: input.source ?? "drag",
      })
      .returning();
    return row;
  }

  async listByAssessment(assessmentId: string) {
    const db = getDb();
    return db
      .select()
      .from(matrixAdjustments)
      .where(eq(matrixAdjustments.assessmentId, assessmentId))
      .orderBy(asc(matrixAdjustments.createdAt));
  }
}
