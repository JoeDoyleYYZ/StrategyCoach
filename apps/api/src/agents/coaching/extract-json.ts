const JSON_FENCE_PATTERN = /```(?:json)?\s*([\s\S]*?)```/i;

export function extractJsonCandidate(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }

  const fenceMatch = JSON_FENCE_PATTERN.exec(trimmed);
  if (fenceMatch?.[1]) {
    return fenceMatch[1].trim();
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return null;
}

export function parseJsonValue(text: string): unknown {
  const candidate = extractJsonCandidate(text);
  if (!candidate) {
    throw new Error("No JSON object found in model output");
  }
  return JSON.parse(candidate) as unknown;
}
