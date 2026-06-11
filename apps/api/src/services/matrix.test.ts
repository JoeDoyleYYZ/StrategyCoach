import { describe, expect, it, vi } from "vitest";
import { HORIZON_COLORS } from "@strategy-coach/shared";
import type { Task } from "../db/schema.js";
import {
  buildMatrixLegend,
  buildMatrixPayload,
  clamp01,
  deterministicJitter,
  normalizeScore,
  normalizedToPixel,
  pixelToNormalized,
  resolveTaskCoordinates,
  syncAssessmentMatrix,
} from "./matrix.js";

function makeTask(overrides: Partial<Task> & Pick<Task, "id" | "title">): Task {
  return {
    id: overrides.id,
    assessmentId: overrides.assessmentId ?? "00000000-0000-0000-0000-000000000001",
    title: overrides.title,
    description: overrides.description ?? null,
    source: overrides.source ?? "manual",
    horizon: overrides.horizon ?? "long",
    strategicness: overrides.strategicness ?? null,
    relevance: overrides.relevance ?? null,
    matrixX: overrides.matrixX ?? null,
    matrixY: overrides.matrixY ?? null,
    userAdjusted: overrides.userAdjusted ?? false,
    createdAt: overrides.createdAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
  };
}

describe("matrix service", () => {
  describe("normalizeScore", () => {
    it("clamps 0–1 values", () => {
      expect(normalizeScore(0)).toBe(0);
      expect(normalizeScore(0.99)).toBe(0.99);
      expect(normalizeScore(0.75)).toBe(0.75);
    });

    it("maps 1–5 scale to 0–1", () => {
      expect(normalizeScore(1)).toBe(0);
      expect(normalizeScore(5)).toBe(1);
      expect(normalizeScore(3)).toBe(0.5);
    });
  });

  describe("clamp01", () => {
    it("clamps out-of-range values", () => {
      expect(clamp01(-0.2)).toBe(0);
      expect(clamp01(1.5)).toBe(1);
    });
  });

  describe("deterministicJitter", () => {
    it("returns stable offsets for the same task id", () => {
      const a = deterministicJitter("a1b2c3d4-e5f6-7890-abcd-ef1234567890");
      const b = deterministicJitter("a1b2c3d4-e5f6-7890-abcd-ef1234567890");
      expect(a).toEqual(b);
    });

    it("returns different offsets for different task ids", () => {
      const a = deterministicJitter("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
      const b = deterministicJitter("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
      expect(a).not.toEqual(b);
    });
  });

  describe("resolveTaskCoordinates", () => {
    it("prefers user-adjusted stored coordinates", () => {
      const task = makeTask({
        id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        title: "Adjusted",
        strategicness: "0.2",
        relevance: "0.2",
        matrixX: "0.9",
        matrixY: "0.85",
        userAdjusted: true,
      });
      expect(resolveTaskCoordinates(task, false)).toEqual({ x: 0.9, y: 0.85 });
    });

    it("computes from scores when no stored coords", () => {
      const task = makeTask({
        id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
        title: "Scored",
        strategicness: "0.8",
        relevance: "0.6",
      });
      const coords = resolveTaskCoordinates(task, true);
      expect(coords).toBeDefined();
      expect(coords!.x).toBeGreaterThanOrEqual(0);
      expect(coords!.x).toBeLessThanOrEqual(1);
      expect(coords!.y).toBeGreaterThanOrEqual(0);
      expect(coords!.y).toBeLessThanOrEqual(1);
    });
  });

  describe("buildMatrixPayload", () => {
    it("maps horizon colors from shared constants", () => {
      expect(buildMatrixLegend()).toEqual(HORIZON_COLORS);
    });

    it("builds payload with axis labels and legend", () => {
      const tasks = [
        makeTask({
          id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
          title: "Planning",
          horizon: "long",
          strategicness: "0.85",
          relevance: "0.9",
        }),
        makeTask({
          id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
          title: "Standup",
          horizon: "short",
          strategicness: "0.2",
          relevance: "0.3",
        }),
      ];
      const payload = buildMatrixPayload(tasks);
      expect(payload.axisLabels).toEqual({
        x: "Strategic-ness",
        y: "Relevance",
      });
      expect(payload.legend).toEqual(HORIZON_COLORS);
      expect(payload.tasks).toHaveLength(2);
      expect(payload.tasks[0]?.label).toBe("Planning");
      expect(payload.tasks[0]?.horizon).toBe("long");
    });

    it("applies jitter when multiple tasks share the same score", () => {
      const shared = { strategicness: "0.5", relevance: "0.5" };
      const tasks = [
        makeTask({
          id: "11111111-1111-1111-1111-111111111111",
          title: "A",
          ...shared,
        }),
        makeTask({
          id: "22222222-2222-2222-2222-222222222222",
          title: "B",
          ...shared,
        }),
      ];
      const payload = buildMatrixPayload(tasks);
      const a = payload.tasks.find((t) => t.taskId.endsWith("11111111"));
      const b = payload.tasks.find((t) => t.taskId.endsWith("222222222222"));
      expect(a).toBeDefined();
      expect(b).toBeDefined();
      expect(a!.x).not.toBe(b!.x);
      expect(a!.y).not.toBe(b!.y);
    });

    it("skips tasks without horizon", () => {
      const tasks = [
        makeTask({
          id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
          title: "Unscored",
          horizon: null,
        }),
      ];
      expect(buildMatrixPayload(tasks).tasks).toHaveLength(0);
    });
  });

  describe("syncAssessmentMatrix", () => {
    it("perserves computed coordinates for scored tasks", async () => {
      const task = makeTask({
        strategicness: "0.8",
        relevance: "0.6",
        horizon: "medium",
      });
      const updateMatrixCoords = vi.fn().mockResolvedValue(task);
      const matrix = await syncAssessmentMatrix(
        {
          tasks: {
            listByAssessment: vi.fn().mockResolvedValue([task]),
            updateMatrixCoords,
          },
        },
        "assessment-1",
      );
      expect(matrix.tasks).toHaveLength(1);
      expect(updateMatrixCoords).toHaveBeenCalledWith(
        task.id,
        expect.any(Number),
        expect.any(Number),
        false,
      );
    });
  });

  describe("pixel helpers", () => {
    const dims = { width: 400, height: 400, padding: 40 };

    it("round-trips normalized and pixel coordinates", () => {
      const normalized = { x: 0.25, y: 0.75 };
      const pixel = normalizedToPixel(normalized.x, normalized.y, dims);
      const back = pixelToNormalized(pixel.px, pixel.py, dims);
      expect(back.x).toBeCloseTo(normalized.x, 5);
      expect(back.y).toBeCloseTo(normalized.y, 5);
    });

    it("places y=1 at the top padding edge", () => {
      const { py } = normalizedToPixel(0.5, 1, dims);
      expect(py).toBe(40);
    });

    it("places y=0 at the bottom padding edge", () => {
      const { py } = normalizedToPixel(0.5, 0, dims);
      expect(py).toBe(360);
    });
  });
});
