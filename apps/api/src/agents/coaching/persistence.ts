import { eq } from "drizzle-orm";
import type {
  AssessmentContext,
  TaskRecord,
  UserName,
} from "@strategy-coach/shared";
import { getDb } from "../../db/client.js";
import { assessmentContext } from "../../db/schema.js";
import type { Repositories } from "../../repositories/index.js";
import type {
  NameCaptureOutput,
  PrioritiesCaptureOutput,
  RoleCaptureOutput,
  TaskCollectionOutput,
  TaskScoringOutput,
} from "./schemas.js";

export async function persistUserName(
  repos: Repositories,
  assessmentId: string,
  userId: string,
  userName: UserName,
): Promise<void> {
  await repos.users.updateName(userId, userName);
  const db = getDb();
  await db
    .update(assessmentContext)
    .set({ userName, updatedAt: new Date() })
    .where(eq(assessmentContext.assessmentId, assessmentId));
}

export async function persistRole(
  _repos: Repositories,
  assessmentId: string,
  output: RoleCaptureOutput,
): Promise<void> {
  const db = getDb();
  await db
    .update(assessmentContext)
    .set({
      role: output.role,
      seniorityLevel: output.seniorityLevel,
      updatedAt: new Date(),
    })
    .where(eq(assessmentContext.assessmentId, assessmentId));
}

export async function persistPriorities(
  _repos: Repositories,
  assessmentId: string,
  output: PrioritiesCaptureOutput,
): Promise<void> {
  const db = getDb();
  await db
    .update(assessmentContext)
    .set({
      quarterlyPriorities: output.quarterlyPriorities,
      updatedAt: new Date(),
    })
    .where(eq(assessmentContext.assessmentId, assessmentId));
}

export async function persistTaskCollection(
  repos: Repositories,
  assessmentId: string,
  output: TaskCollectionOutput,
  existingTasks: TaskRecord[],
): Promise<TaskRecord[]> {
  const existingById = new Map(existingTasks.map((task) => [task.id, task]));
  const persisted: TaskRecord[] = [];

  for (const draft of output.tasks) {
    const existing = existingById.get(draft.id);
    if (existing) {
      const updated = await repos.tasks.update(draft.id, {
        title: draft.title,
        description: draft.description,
      });
      if (updated) {
        persisted.push(mapDbTaskToRecord(updated));
      }
      continue;
    }

    const created = await repos.tasks.create({
      assessmentId,
      title: draft.title,
      description: draft.description,
      source: draft.source,
    });
    persisted.push(mapDbTaskToRecord(created));
  }

  return persisted;
}

export async function persistTaskScoring(
  repos: Repositories,
  output: TaskScoringOutput,
): Promise<TaskRecord[]> {
  const persisted: TaskRecord[] = [];

  for (const task of output.tasks) {
    const updated = await repos.tasks.update(task.id, {
      title: task.title,
      description: task.description,
      horizon: task.horizon,
      strategicness: task.strategicness,
      relevance: task.relevance,
    });
    if (updated) {
      persisted.push(mapDbTaskToRecord(updated));
    }
  }

  return persisted;
}

export function mergeContextUpdate(
  context: AssessmentContext,
  phase: "NAME_CAPTURE" | "ROLE_CAPTURE" | "PRIORITIES_CAPTURE",
  output: NameCaptureOutput | RoleCaptureOutput | PrioritiesCaptureOutput,
): AssessmentContext {
  switch (phase) {
    case "NAME_CAPTURE":
      return { ...context, userName: (output as NameCaptureOutput).userName };
    case "ROLE_CAPTURE": {
      const roleOutput = output as RoleCaptureOutput;
      return {
        ...context,
        role: roleOutput.role,
        seniorityLevel: roleOutput.seniorityLevel,
      };
    }
    case "PRIORITIES_CAPTURE":
      return {
        ...context,
        quarterlyPriorities: (output as PrioritiesCaptureOutput).quarterlyPriorities,
      };
  }
}

function mapDbTaskToRecord(task: {
  id: string;
  title: string;
  description: string | null;
  source: "manual" | "calendar" | "slack" | "email";
  horizon: "short" | "medium" | "long" | "very_long" | null;
  strategicness: string | null;
  relevance: string | null;
}): TaskRecord {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? undefined,
    source: task.source,
    horizon: task.horizon ?? "medium",
    strategicness: task.strategicness ? Number(task.strategicness) : 0,
    relevance: task.relevance ? Number(task.relevance) : 0,
  };
}

export { mapDbTaskToRecord };
