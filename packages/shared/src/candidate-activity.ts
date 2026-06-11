import { z } from "zod";
import { TaskSourceSchema } from "./task-record.js";

export const CandidateActivitySchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  notes: z.string().optional(),
  source: TaskSourceSchema,
});

export type CandidateActivity = z.infer<typeof CandidateActivitySchema>;
