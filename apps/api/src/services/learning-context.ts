import type { Repositories } from "../repositories/index.js";

export interface PriorQuarterSummary {
  assessmentId: string;
  quarterLabel: string;
  completedAt: string | null;
  recommendationCount: number;
  outcomeCounts: Record<string, number>;
  offloadedTaskTitles: string[];
}

export interface LearningContext {
  hints: Array<{
    id: string;
    hintText: string;
    sourceAssessmentId: string | null;
    createdAt: string;
  }>;
  priorQuarterSummaries: PriorQuarterSummary[];
  promptBlock: string;
}

export async function buildLearningContext(
  repos: Repositories,
  userId: string,
): Promise<LearningContext> {
  const hints = await repos.learningHints.listForUser(userId);
  const assessments = await repos.assessments.listByUser(userId);
  const completed = assessments.filter((a) => a.status === "COMPLETE");

  const priorQuarterSummaries: PriorQuarterSummary[] = [];

  for (const assessment of completed.slice(0, 3)) {
    const recommendations = await repos.recommendations.listByAssessment(
      assessment.id,
    );
    const outcomes = await repos.outcomeLogs.listByAssessment(assessment.id);
    const tasks = await repos.tasks.listByAssessment(assessment.id);
    const taskById = new Map(tasks.map((t) => [t.id, t]));

    const outcomeCounts: Record<string, number> = {};
    const offloadedTaskTitles: string[] = [];

    for (const outcome of outcomes) {
      outcomeCounts[outcome.status] = (outcomeCounts[outcome.status] ?? 0) + 1;
      if (outcome.status === "offloaded" || outcome.status === "automated") {
        const rec = recommendations.find((r) => r.id === outcome.recommendationId);
        const task = rec ? taskById.get(rec.taskId) : undefined;
        if (task) {
          offloadedTaskTitles.push(task.title);
        }
      }
    }

    priorQuarterSummaries.push({
      assessmentId: assessment.id,
      quarterLabel: assessment.quarterLabel,
      completedAt: assessment.completedAt?.toISOString() ?? null,
      recommendationCount: recommendations.length,
      outcomeCounts,
      offloadedTaskTitles,
    });
  }

  const promptBlock = formatLearningPromptBlock(
    hints.map((h) => ({
      hintText: h.hintText,
      quarterLabel: completed.find((a) => a.id === h.sourceAssessmentId)?.quarterLabel,
    })),
    priorQuarterSummaries,
  );

  return {
    hints: hints.map((h) => ({
      id: h.id,
      hintText: h.hintText,
      sourceAssessmentId: h.sourceAssessmentId ?? null,
      createdAt: h.createdAt.toISOString(),
    })),
    priorQuarterSummaries,
    promptBlock,
  };
}

function formatLearningPromptBlock(
  hints: Array<{ hintText: string; quarterLabel?: string }>,
  summaries: PriorQuarterSummary[],
): string {
  if (hints.length === 0 && summaries.length === 0) {
    return "";
  }

  const lines: string[] = ["## Prior quarter learning context", ""];

  if (hints.length > 0) {
    lines.push("### Tuning hints from past assessments");
    for (const hint of hints.slice(0, 10)) {
      const suffix = hint.quarterLabel ? ` (${hint.quarterLabel})` : "";
      lines.push(`- ${hint.hintText}${suffix}`);
    }
    lines.push("");
  }

  if (summaries.length > 0) {
    lines.push("### Recent quarter outcomes");
    for (const summary of summaries) {
      const counts = Object.entries(summary.outcomeCounts)
        .map(([status, count]) => `${status}: ${count}`)
        .join(", ");
      lines.push(
        `- **${summary.quarterLabel}**: ${summary.recommendationCount} recommendations` +
          (counts ? ` (${counts})` : ""),
      );
      if (summary.offloadedTaskTitles.length > 0) {
        lines.push(
          `  Offloaded/automated: ${summary.offloadedTaskTitles.join(", ")}`,
        );
      }
    }
  }

  return lines.join("\n");
}
