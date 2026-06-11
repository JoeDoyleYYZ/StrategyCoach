import { extractJsonCandidate } from "./extract-json.js";

/** Patterns that indicate internal agent reasoning — never show to users. */
const INTERNAL_LINE_PATTERNS = [
  /^checking the .* schema/i,
  /^validating (against|the)/i,
  /^looking (at|up|for) (the )?`/i,
  /^reading (the )?file/i,
  /^searching (the )?(codebase|repo)/i,
  /^i('ll| will) (check|read|search|validate)/i,
  /^let me (check|read|search|validate)/i,
];

export interface SplitAssistantResponse {
  /** User-facing coaching prose (no JSON, no internal meta). */
  displayText: string;
  /** Raw JSON string for structured parsing, if present. */
  jsonCandidate: string | null;
}

/**
 * Split model output into conversational text vs structured JSON.
 * Golden fixtures use prose first, then a ```json fence.
 */
export function splitAssistantResponse(rawText: string): SplitAssistantResponse {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { displayText: "", jsonCandidate: null };
  }

  const jsonCandidate = extractJsonCandidate(trimmed);
  let displayText = trimmed;

  if (jsonCandidate) {
    const fenceMatch = /```(?:json)?\s*[\s\S]*?```/i.exec(displayText);
    if (fenceMatch?.index !== undefined) {
      displayText = displayText.slice(0, fenceMatch.index).trim();
    } else {
      const braceStart = displayText.indexOf("{");
      if (braceStart > 0) {
        displayText = displayText.slice(0, braceStart).trim();
      } else if (braceStart === 0) {
        displayText = "";
      }
    }
  }

  displayText = filterInternalLines(displayText);

  return { displayText, jsonCandidate };
}

function filterInternalLines(text: string): string {
  const lines = text.split(/\r?\n/);
  const kept = lines.filter(
    (line) => !INTERNAL_LINE_PATTERNS.some((pattern) => pattern.test(line.trim())),
  );
  return kept.join("\n").trim();
}
