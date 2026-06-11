import type { AssessmentContext, TaskRecord } from "@strategy-coach/shared";
import type { Repositories } from "../../repositories/index.js";
import {
  mergeContextUpdate,
  persistPriorities,
  persistRole,
  persistTaskCollection,
  persistTaskScoring,
  persistUserName,
} from "./persistence.js";
import {
  getPhaseOutputSchema,
  type NameCaptureOutput,
  type PrioritiesCaptureOutput,
  type RoleCaptureOutput,
  type TaskCollectionOutput,
  type TaskScoringOutput,
} from "./schemas.js";
import type { CoachingInterviewPhase } from "./types.js";

export interface PhaseHandlerContext {
  repos: Repositories;
  assessmentId: string;
  userId: string;
  context: AssessmentContext;
  tasks: TaskRecord[];
}

export interface PhaseHandlerResult {
  context: AssessmentContext;
  tasks: TaskRecord[];
}

export async function applyPhaseStructuredOutput(
  phase: CoachingInterviewPhase,
  output: unknown,
  handlerContext: PhaseHandlerContext,
): Promise<PhaseHandlerResult> {
  const schema = getPhaseOutputSchema(phase);
  const parsed = schema.parse(output);

  switch (phase) {
    case "NAME_CAPTURE": {
      const nameOutput = parsed as NameCaptureOutput;
      await persistUserName(
        handlerContext.repos,
        handlerContext.assessmentId,
        handlerContext.userId,
        nameOutput.userName,
      );
      return {
        context: mergeContextUpdate(handlerContext.context, phase, nameOutput),
        tasks: handlerContext.tasks,
      };
    }
    case "ROLE_CAPTURE": {
      const roleOutput = parsed as RoleCaptureOutput;
      if (roleOutput.role && roleOutput.seniorityLevel) {
        await persistRole(handlerContext.repos, handlerContext.assessmentId, roleOutput);
        return {
          context: mergeContextUpdate(handlerContext.context, phase, roleOutput),
          tasks: handlerContext.tasks,
        };
      }
      return {
        context: handlerContext.context,
        tasks: handlerContext.tasks,
      };
    }
    case "PRIORITIES_CAPTURE": {
      const prioritiesOutput = parsed as PrioritiesCaptureOutput;
      if (prioritiesOutput.quarterlyPriorities.length > 0) {
        await persistPriorities(
          handlerContext.repos,
          handlerContext.assessmentId,
          prioritiesOutput,
        );
        return {
          context: mergeContextUpdate(handlerContext.context, phase, prioritiesOutput),
          tasks: handlerContext.tasks,
        };
      }
      return {
        context: handlerContext.context,
        tasks: handlerContext.tasks,
      };
    }
    case "TASK_COLLECTION": {
      const tasksOutput = parsed as TaskCollectionOutput;
      const tasks = await persistTaskCollection(
        handlerContext.repos,
        handlerContext.assessmentId,
        tasksOutput,
        handlerContext.tasks,
      );
      return {
        context: handlerContext.context,
        tasks,
      };
    }
    case "TASK_SCORING": {
      const scoringOutput = parsed as TaskScoringOutput;
      const tasks = await persistTaskScoring(
        handlerContext.repos,
        handlerContext.assessmentId,
        scoringOutput,
      );
      return {
        context: handlerContext.context,
        tasks,
      };
    }
  }
}

export function getNextInterviewPhase(
  phase: CoachingInterviewPhase,
): CoachingInterviewPhase | null {
  const order: CoachingInterviewPhase[] = [
    "NAME_CAPTURE",
    "ROLE_CAPTURE",
    "PRIORITIES_CAPTURE",
    "TASK_COLLECTION",
    "TASK_SCORING",
  ];
  const index = order.indexOf(phase);
  if (index < 0 || index >= order.length - 1) {
    return null;
  }
  return order[index + 1] ?? null;
}
