import { z } from "zod";
import { TaskHorizonSchema } from "./task-record.js";

export const MatrixTaskPointSchema = z.object({
  taskId: z.string().uuid(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  horizon: TaskHorizonSchema,
  label: z.string(),
});

export const MatrixPayloadSchema = z.object({
  tasks: z.array(MatrixTaskPointSchema),
  axisLabels: z.object({
    x: z.string(),
    y: z.string(),
  }),
  legend: z.record(
    TaskHorizonSchema,
    z.object({
      color: z.string(),
      label: z.string(),
    }),
  ),
});

export type MatrixPayload = z.infer<typeof MatrixPayloadSchema>;
