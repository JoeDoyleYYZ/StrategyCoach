import {
  CandidateActivitySchema,
  type CandidateActivity,
} from "@strategy-coach/shared";

/** Manual task payload from API / task repository before aggregator normalization. */
export interface ManualTaskInput {
  id?: string;
  title: string;
  description?: string | null;
  notes?: string | null;
}

function resolveNotes(input: ManualTaskInput): string | undefined {
  const raw = input.notes ?? input.description;
  if (raw == null) {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeManualTask(input: ManualTaskInput): CandidateActivity {
  const candidate: CandidateActivity = {
    id: input.id ?? crypto.randomUUID(),
    title: input.title.trim(),
    source: "manual",
    ...(resolveNotes(input) !== undefined ? { notes: resolveNotes(input) } : {}),
  };

  return CandidateActivitySchema.parse(candidate);
}

export function normalizeManualTasks(
  inputs: ManualTaskInput[],
): CandidateActivity[] {
  return inputs.map(normalizeManualTask);
}
