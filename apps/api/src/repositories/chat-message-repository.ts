import { asc, eq } from "drizzle-orm";
import type { AssessmentPhase } from "@strategy-coach/shared";
import { getDb } from "../db/client.js";
import { chatMessages } from "../db/schema.js";

export interface AppendChatMessageInput {
  assessmentId: string;
  role: "user" | "assistant" | "system";
  content: string;
  phase: AssessmentPhase;
  metadata?: { promptVersion?: string; runId?: string };
}

export class ChatMessageRepository {
  async append(input: AppendChatMessageInput) {
    const db = getDb();
    const [row] = await db.insert(chatMessages).values(input).returning();
    return row;
  }

  async listByAssessment(assessmentId: string) {
    const db = getDb();
    return db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.assessmentId, assessmentId))
      .orderBy(asc(chatMessages.createdAt));
  }
}
