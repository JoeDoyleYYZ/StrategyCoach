import { describe, expect, it } from "vitest";
import { splitAssistantResponse } from "./response-format.js";

describe("splitAssistantResponse", () => {
  it("keeps prose and extracts json from golden fixture shape", () => {
    const raw = `Great to meet you, Alex! I'll use Alex throughout our conversation.

\`\`\`json
{"userName": "Alex"}
\`\`\``;

    const { displayText, jsonCandidate } = splitAssistantResponse(raw);
    expect(displayText).toBe(
      "Great to meet you, Alex! I'll use Alex throughout our conversation.",
    );
    expect(jsonCandidate).toBe('{"userName": "Alex"}');
  });

  it("strips internal schema-check narration", () => {
    const raw = `Checking the \`UserName\` schema so the response matches the expected format.
Great to meet you, Jordan!

\`\`\`json
{"userName": "Jordan"}
\`\`\``;

    const { displayText, jsonCandidate } = splitAssistantResponse(raw);
    expect(displayText).toBe("Great to meet you, Jordan!");
    expect(jsonCandidate).toContain("Jordan");
  });

  it("returns empty display when only json present", () => {
    const raw = '{"userName": "Sam"}';
    const { displayText, jsonCandidate } = splitAssistantResponse(raw);
    expect(displayText).toBe("");
    expect(jsonCandidate).toBe('{"userName": "Sam"}');
  });
});
