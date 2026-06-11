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
import { normalizeTaskTitle, resolveTaskRow } from "./task-match.js";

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
  let rows = await repos.tasks.listByAssessment(assessmentId);
  const existingById = new Map(rows.map((task) => [task.id, task]));
  const existingByTitle = new Map(
    rows.map((task) => [normalizeTaskTitle(task.title), task]),
  );

  for (const draft of output.tasks) {
    const byId = draft.id ? existingById.get(draft.id) : undefined;
    const byTitle = existingByTitle.get(normalizeTaskTitle(draft.title));
    const existing = byId ?? byTitle;

    if (existing) {
      const updated = await repos.tasks.update(existing.id, {
        title: draft.title,
        description: draft.description,
      });
      if (updated) {
        const record = mapDbTaskToRecord(updated);
        existingById.set(existing.id, record);
        existingByTitle.set(normalizeTaskTitle(record.title), updated);
      }
      continue;
    }

    const created = await repos.tasks.create({
      assessmentId,
      title: draft.title,
      description: draft.description,
      source: draft.source,
    });
    existingById.set(created.id, mapDbTaskToRecord(created));
    existingByTitle.set(normalizeTaskTitle(created.title), created);
  }

  rows = await repos.tasks.listByAssessment(assessmentId);
  return rows.map(mapDbTaskToRecord);
}

export async function persistTaskScoring(
  repos: Repositories,
  assessmentId: string,
  output: TaskScoringOutput,
): Promise<TaskRecord[]> {
  const rows = await repos.tasks.listByAssessment(assessmentId);

  for (const task of output.tasks) {
    const target = resolveTaskRow(rows, task);
    if (!target) {
      continue;
    }

    await repos.tasks.update(target.id, {
      title: task.title,
      description: task.description,
      horizon: task.horizon,
      strategicness: task.strategicness,
      relevance: task.relevance,
    });
  }

  const allRows = await repos.tasks.listByAssessment(assessmentId);
  return allRows.map(mapDbTaskToRecord);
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
  const record: TaskRecord = {
    id: task.id,
    title: task.title,
    description: task.description ?? undefined,
    source: task.source,
  };

  if (task.horizon) {
    record.horizon = task.horizon;
  }

  if (task.strategicness) {
    record.strategicness = Number(task.strategicness);
  }

  if (task.relevance) {
    record.relevance = Number(task.relevance);
  }

  return record;
}

export { mapDbTaskToRecord };
