import type { Task } from "../../db/schema.js";

export function normalizeTaskTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

export function resolveTaskRow(
  rows: Task[],
  candidate: { id?: string; title: string },
): Task | undefined {
  if (candidate.id) {
    const byId = rows.find((row) => row.id === candidate.id);
    if (byId) {
      return byId;
    }
  }

  const normalized = normalizeTaskTitle(candidate.title);
  return rows.find((row) => normalizeTaskTitle(row.title) === normalized);
}
