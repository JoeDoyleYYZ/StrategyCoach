import { feedbackPrompt, PROMPT_VERSION } from "@strategy-coach/agent-prompts";
import type { MatrixPayload, Recommendation } from "@strategy-coach/shared";
import { injectPromptTemplate } from "../coaching/prompts.js";
import type { FeedbackPhase } from "./schemas.js";

export interface FeedbackPromptContext {
  userName?: string;
}

const PHASE_INSTRUCTIONS: Record<FeedbackPhase, string> = {
  MATRIX_SATISFACTION: `## Phase: MATRIX_SATISFACTION

Ask {{userName}} whether they are satisfied with the matrix placement. This is the gate before recommendations.

- If they confirm satisfaction (yes, looks good, ready to move on), set \`matrixSatisfied\` to true.
- If they want further changes (drag or chat adjustments), set \`matrixSatisfied\` to false and encourage specific adjustments.
- When they explain why they moved items, capture distilled \`learningHints\` (short strings for next quarter's coaching context).
- Address {{userName}} naturally in \`assistantMessage\`.

Return JSON only:

\`\`\`json
{
  "matrixSatisfied": true,
  "learningHints": ["Optional hint about scoring patterns"],
  "assistantMessage": "Brief reflective reply to the user"
}
\`\`\``,

  OUTCOME_DISCUSSION: `## Phase: OUTCOME_DISCUSSION

Present prior recommendations to {{userName}} and help them log outcomes.

Statuses: offloaded, automated, ignored, in_progress, completed.

- Parse any outcome statuses the user provides into \`outcomes\` (recommendationId must match input list).
- Capture \`learningHints\` when the user explains patterns (e.g. consistently ignoring standup delegation).
- Set \`outcomesComplete\` to true only when every recommendation has been discussed or the user explicitly wants to finish.
- Address {{userName}} in \`assistantMessage\`.

Return JSON only:

\`\`\`json
{
  "outcomes": [
    { "recommendationId": "<uuid>", "status": "offloaded", "notes": "optional" }
  ],
  "learningHints": ["Optional tuning hint"],
  "outcomesComplete": false,
  "assistantMessage": "Brief reflective reply"
}
\`\`\``,
};

export function contextToPromptVars(
  context: FeedbackPromptContext,
): Record<string, string> {
  return {
    PROMPT_VERSION,
    userName: context.userName ?? "there",
  };
}

export function buildFeedbackSystemPrompt(context: FeedbackPromptContext): string {
  return injectPromptTemplate(feedbackPrompt(), contextToPromptVars(context));
}

export function buildFeedbackPhasePrompt(
  phase: FeedbackPhase,
  context: FeedbackPromptContext,
): string {
  const phaseBlock = injectPromptTemplate(
    PHASE_INSTRUCTIONS[phase],
    contextToPromptVars(context),
  );
  return `${buildFeedbackSystemPrompt(context)}\n\n---\n\n${phaseBlock}`;
}

export function buildMatrixSatisfactionUserMessage(
  matrix: MatrixPayload | undefined,
  userMessage: string,
): string {
  const parts = [
    "The user is reviewing their matrix. Determine if they are satisfied.",
    userMessage ? `User message:\n${userMessage}` : "User has not replied yet — ask if they are satisfied with the matrix.",
  ];
  if (matrix?.tasks.length) {
    parts.push(
      "Current matrix snapshot:",
      JSON.stringify(
        {
          taskCount: matrix.tasks.length,
          tasks: matrix.tasks.map((t) => ({
            taskId: t.taskId,
            label: t.label,
            x: t.x,
            y: t.y,
            horizon: t.horizon,
          })),
        },
        null,
        2,
      ),
    );
  }
  return parts.join("\n\n");
}

export function buildOutcomeDiscussionUserMessage(
  recommendations: Recommendation[],
  existingOutcomeRecommendationIds: string[],
  userMessage: string,
): string {
  const pending = recommendations.filter(
    (r) => !existingOutcomeRecommendationIds.includes(r.id),
  );
  return [
    "Help the user log outcomes for these recommendations.",
    `Recommendations (${recommendations.length} total, ${pending.length} without outcomes yet):`,
    JSON.stringify(
      recommendations.map((r) => ({
        id: r.id,
        taskId: r.taskId,
        type: r.type,
        body: r.body,
        hasOutcome: existingOutcomeRecommendationIds.includes(r.id),
      })),
      null,
      2,
    ),
    userMessage
      ? `User message:\n${userMessage}`
      : "User has not replied yet — ask about outcomes for each recommendation.",
  ].join("\n\n");
}

export function buildFeedbackRunPrompt(
  phase: FeedbackPhase,
  context: FeedbackPromptContext,
  userMessage: string,
  extras: {
    matrix?: MatrixPayload;
    recommendations?: Recommendation[];
    existingOutcomeRecommendationIds?: string[];
  } = {},
): { systemPrompt: string; userMessage: string } {
  const systemPrompt = buildFeedbackPhasePrompt(phase, context);
  const phaseUserMessage =
    phase === "MATRIX_SATISFACTION"
      ? buildMatrixSatisfactionUserMessage(extras.matrix, userMessage)
      : buildOutcomeDiscussionUserMessage(
          extras.recommendations ?? [],
          extras.existingOutcomeRecommendationIds ?? [],
          userMessage,
        );

  return { systemPrompt, userMessage: phaseUserMessage };
}

export { PROMPT_VERSION };
