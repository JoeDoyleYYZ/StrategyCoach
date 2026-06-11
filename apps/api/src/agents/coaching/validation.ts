import type { z } from "zod";
import { extractJsonCandidate, parseJsonValue } from "./extract-json.js";
import { formatZodErrors } from "./schemas.js";

export interface ParseWithRepairResult<T> {
  data: T;
  repaired: boolean;
}

export interface RepairRequest {
  schemaErrors: string;
  rawOutput: string;
  phaseInstructions: string;
}

export async function parseWithRepair<T>(
  rawText: string,
  schema: z.ZodSchema<T>,
  repair: (request: RepairRequest) => Promise<string>,
  phaseInstructions: string,
): Promise<ParseWithRepairResult<T>> {
  const firstAttempt = tryParse(rawText, schema);
  if (firstAttempt.success) {
    return { data: firstAttempt.data, repaired: false };
  }

  const repairedRaw = await repair({
    schemaErrors: firstAttempt.error,
    rawOutput: rawText,
    phaseInstructions,
  });

  const secondAttempt = tryParse(repairedRaw, schema);
  if (secondAttempt.success) {
    return { data: secondAttempt.data, repaired: true };
  }

  throw new Error(
    `Structured output validation failed after repair: ${secondAttempt.error}`,
  );
}

function tryParse<T>(
  rawText: string,
  schema: z.ZodSchema<T>,
):
  | { success: true; data: T }
  | { success: false; error: string } {
  try {
    const value = parseJsonValue(rawText);
    const parsed = schema.safeParse(value);
    if (parsed.success) {
      return { success: true, data: parsed.data };
    }
    return { success: false, error: formatZodErrors(parsed.error) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const candidate = extractJsonCandidate(rawText);
    if (candidate) {
      try {
        JSON.parse(candidate);
      } catch {
        return { success: false, error: `Invalid JSON: ${message}` };
      }
    }
    return { success: false, error: message };
  }
}

export function buildRepairPrompt(request: RepairRequest): string {
  return [
    "Your previous response did not match the required JSON schema.",
    `Schema errors: ${request.schemaErrors}`,
    "Return corrected JSON only — no markdown fences, no commentary.",
    "Phase instructions:",
    request.phaseInstructions,
    "Previous output:",
    request.rawOutput,
  ].join("\n\n");
}
