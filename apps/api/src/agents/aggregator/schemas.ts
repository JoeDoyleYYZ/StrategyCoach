import { CandidateActivitySchema } from "@strategy-coach/shared";
import { z } from "zod";

export const AggregatorOutputSchema = z.object({
  candidates: z.array(CandidateActivitySchema),
  nudgeMessage: z.string().min(1),
});

export type AggregatorOutput = z.infer<typeof AggregatorOutputSchema>;

export function formatZodErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}
