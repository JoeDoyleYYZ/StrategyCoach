import {
  AXIS_LABELS,
  HORIZON_COLORS,
  type MatrixPayload,
  type TaskRecord,
} from "@strategy-coach/shared";
import type { Task } from "../db/schema.js";

/** Plot area dimensions for pixel ↔ normalized coordinate conversion. */
export interface PlotDimensions {
  width: number;
  height: number;
  /** Inset from each edge (default 40). */
  padding?: number;
}

const DEFAULT_PADDING = 40;
const JITTER_RADIUS = 0.018;

/** Clamp a value to the closed interval [0, 1]. */
export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Normalize a score that may be 0–1 or integer 1–5 to 0–1 axis space. */
export function normalizeScore(value: number): number {
  if (Number.isInteger(value) && value >= 1 && value <= 5) {
    return clamp01((value - 1) / 4);
  }
  return clamp01(value);
}

/** Deterministic pseudo-random offset from task id (stable across runs). */
export function deterministicJitter(taskId: string): { dx: number; dy: number } {
  let hash = 0;
  for (let i = 0; i < taskId.length; i++) {
    hash = (hash * 31 + taskId.charCodeAt(i)) | 0;
  }
  const angle = ((hash & 0xffff) / 0xffff) * Math.PI * 2;
  const radius = JITTER_RADIUS * (0.6 + ((hash >>> 16) & 0xff) / 255);
  return {
    dx: Math.cos(angle) * radius,
    dy: Math.sin(angle) * radius,
  };
}

function parseNumeric(value: string | null | undefined): number | undefined {
  if (value == null) {
    return undefined;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function taskHasPlottableHorizon(
  task: Task,
): task is Task & { horizon: NonNullable<Task["horizon"]> } {
  return task.horizon != null;
}

/** Resolve normalized matrix coordinates for a single task row. */
export function resolveTaskCoordinates(
  task: Task,
  applyJitter: boolean,
): { x: number; y: number } | undefined {
  if (!taskHasPlottableHorizon(task)) {
    return undefined;
  }

  const storedX = parseNumeric(task.matrixX);
  const storedY = parseNumeric(task.matrixY);

  if (task.userAdjusted && storedX != null && storedY != null) {
    return { x: clamp01(storedX), y: clamp01(storedY) };
  }

  if (storedX != null && storedY != null) {
    return { x: clamp01(storedX), y: clamp01(storedY) };
  }

  const strategicness = parseNumeric(task.strategicness);
  const relevance = parseNumeric(task.relevance);
  if (strategicness == null || relevance == null) {
    return undefined;
  }

  let x = normalizeScore(strategicness);
  let y = normalizeScore(relevance);

  if (applyJitter) {
    const { dx, dy } = deterministicJitter(task.id);
    x = clamp01(x + dx);
    y = clamp01(y + dy);
  }

  return { x, y };
}

/** Map a DB task row to a matrix point; returns undefined if not plottable. */
export function taskToMatrixPoint(
  task: Task,
  applyJitter: boolean,
): MatrixPayload["tasks"][number] | undefined {
  if (!taskHasPlottableHorizon(task)) {
    return undefined;
  }

  const coords = resolveTaskCoordinates(task, applyJitter);
  if (!coords) {
    return undefined;
  }

  return {
    taskId: task.id,
    x: coords.x,
    y: coords.y,
    horizon: task.horizon,
    label: task.title,
  };
}

/** Build legend from shared horizon color constants. */
export function buildMatrixLegend(): MatrixPayload["legend"] {
  return { ...HORIZON_COLORS };
}

/**
 * Build a MatrixPayload from task rows.
 * User-adjusted coordinates take precedence; computed positions use deterministic jitter.
 */
export function buildMatrixPayload(tasks: Task[]): MatrixPayload {
  const plottable = tasks.filter(taskHasPlottableHorizon);
  const scoreGroups = new Map<string, Task[]>();

  for (const task of plottable) {
    if (task.userAdjusted || task.matrixX != null) {
      continue;
    }
    const s = parseNumeric(task.strategicness);
    const r = parseNumeric(task.relevance);
    if (s == null || r == null) {
      continue;
    }
    const key = `${normalizeScore(s).toFixed(3)}:${normalizeScore(r).toFixed(3)}`;
    const group = scoreGroups.get(key) ?? [];
    group.push(task);
    scoreGroups.set(key, group);
  }

  const needsJitter = new Set<string>();
  for (const group of scoreGroups.values()) {
    if (group.length > 1) {
      for (const task of group) {
        needsJitter.add(task.id);
      }
    }
  }

  const points: MatrixPayload["tasks"] = [];
  for (const task of plottable) {
    const applyJitter = needsJitter.has(task.id);
    const point = taskToMatrixPoint(task, applyJitter);
    if (point) {
      points.push(point);
    }
  }

  return {
    tasks: points,
    axisLabels: { ...AXIS_LABELS },
    legend: buildMatrixLegend(),
  };
}

/** Convert normalized axis coords to pixel position within the plot area. */
export function normalizedToPixel(
  x: number,
  y: number,
  dims: PlotDimensions,
): { px: number; py: number } {
  const padding = dims.padding ?? DEFAULT_PADDING;
  const plotWidth = dims.width - padding * 2;
  const plotHeight = dims.height - padding * 2;
  return {
    px: padding + clamp01(x) * plotWidth,
    py: padding + (1 - clamp01(y)) * plotHeight,
  };
}

/** Convert pixel position to normalized axis coords (Y increases upward on the matrix). */
export function pixelToNormalized(
  px: number,
  py: number,
  dims: PlotDimensions,
): { x: number; y: number } {
  const padding = dims.padding ?? DEFAULT_PADDING;
  const plotWidth = dims.width - padding * 2;
  const plotHeight = dims.height - padding * 2;
  const x = plotWidth > 0 ? (px - padding) / plotWidth : 0;
  const y = plotHeight > 0 ? 1 - (py - padding) / plotHeight : 0;
  return { x: clamp01(x), y: clamp01(y) };
}

/** Map a DB task to a shared TaskRecord (defaults for in-progress unscored fields). */
export function dbTaskToRecord(task: Task): TaskRecord {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? undefined,
    source: task.source,
    horizon: task.horizon ?? "medium",
    strategicness: parseNumeric(task.strategicness) ?? 0,
    relevance: parseNumeric(task.relevance) ?? 0,
  };
}
