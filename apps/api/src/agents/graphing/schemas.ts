import { z } from "zod";
import { MatrixPayloadSchema, TaskRecordSchema } from "@strategy-coach/shared";

export const GraphingValidationOutputSchema = z.object({
  tasks: z.array(TaskRecordSchema).min(1),
});

export type GraphingValidationOutput = z.infer<typeof GraphingValidationOutputSchema>;

export { MatrixPayloadSchema };

export function formatZodErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}
