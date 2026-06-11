import type { TaskRecord } from "./task-record.js";

export const HORIZON_COLORS: Record<
  TaskRecord["horizon"],
  { color: string; label: string }
> = {
  short: { color: "#E53935", label: "Short (1 week)" },
  medium: { color: "#FDD835", label: "Medium (1 month)" },
  long: { color: "#43A047", label: "Long (1 quarter)" },
  very_long: { color: "#1E88E5", label: "Very long (1 year)" },
};

export const AXIS_LABELS = {
  x: "Strategic-ness",
  y: "Relevance",
} as const;
