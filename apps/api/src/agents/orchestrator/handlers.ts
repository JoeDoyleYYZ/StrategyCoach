import type {
  AssessmentContext,
  AssessmentPhase,
  MatrixPayload,
  Recommendation,
  TaskRecord,
} from "@strategy-coach/shared";
import {
  isUserVisibleChatMessage,
  NAME_CAPTURE_GREETING_MESSAGE,
} from "@strategy-coach/shared";
import { runAggregator } from "../aggregator/index.js";
import { getNextInterviewPhase } from "../coaching/handlers.js";
import { PHASE_OPENING_USER_MESSAGE } from "../coaching/phase-opening.js";
import { createCoachingRunner, type CoachingRunner } from "../coaching/runner.js";
import {
  isCoachingInterviewPhase,
  type CoachingInterviewPhase,
  type LlmClient,
} from "../coaching/types.js";
import {
  createFeedbackRunner,
  mapDbRecommendation,
  persistLearningHints,
  persistOutcomes,
  persistRecommendations,
  type FeedbackPhase,
  type FeedbackRunner,
  type MatrixSatisfactionOutput,
  type OutcomeDiscussionOutput,
} from "../feedback/index.js";
import { RecommendationsOutputSchema as FeedbackRecommendationsOutputSchema } from "../feedback/schemas.js";
import type { GraphingRunner } from "../graphing/runner.js";
import type { Repositories } from "../../repositories/index.js";
import { buildLearningContext } from "../../services/learning-context.js";
import { buildMatrixPayload, dbTaskToRecord, syncAssessmentMatrix } from "../../services/matrix.js";
import { PROMPT_VERSION, buildPostInterviewRunPrompt } from "./prompt.js";
import { MatrixReviewOutputSchema, RecommendationsOutputSchema } from "./schemas.js";
import {
  getNextPhase,
  isUserConfirmation,
  requiresGraphingHandoff,
  validatePhaseComplete,
} from "./state-machine.js";
import { extractJsonCandidate } from "../coaching/extract-json.js";

export interface OrchestratorLogger {
  info(payload: Record<string, unknown>, message: string): void;
  warn?(payload: Record<string, unknown>, message: string): void;
  error(payload: Record<string, unknown>, message: string): void;
}

export interface OrchestratorRunnerDeps {
  repos: Repositories;
  apiKey: string;
  coachingRunnerFactory?: (onToken?: (token: string) => void) => CoachingRunner;
  feedbackRunnerFactory?: (onToken?: (token: string) => void) => FeedbackRunner;
  graphingRunner?: GraphingRunner;
  llmClientFactory?: (
    agentId: string | undefined,
    onAgentCreated: (agentId: string) => Promise<void>,
    onToken?: (token: string) => void,
  ) => LlmClient;
  logger?: OrchestratorLogger;
}

export interface HandleUserMessageInput {
  assessmentId: string;
  userId: string;
  userMessage: string;
  onToken?: (token: string) => void;
}

export interface OrchestratorTurnResult {
  assistantText: string;
  /** Proactive opening message for the phase we just entered (second chat bubble). */
  followUpAssistantText?: string;
  phase: AssessmentPhase;
  previousPhase?: AssessmentPhase;
  phaseTransitioned: boolean;
  runId?: string;
  agentId?: string;
  matrix?: MatrixPayload;
  promptVersion: string;
}

export interface SessionBootstrapResult {
  phase: AssessmentPhase;
  agentId?: string;
  started: boolean;
}

const noopLogger: OrchestratorLogger = {
  info: () => undefined,
  error: () => undefined,
};

export class OrchestratorRunner {
  private readonly logger: OrchestratorLogger;

  constructor(private readonly deps: OrchestratorRunnerDeps) {
    this.logger = deps.logger ?? noopLogger;
  }

  async bootstrapSession(
    assessmentId: string,
    userId: string,
  ): Promise<SessionBootstrapResult> {
    const assessment = await this.deps.repos.assessments.getById(assessmentId);
    if (!assessment || assessment.userId !== userId) {
      throw Object.assign(new Error("Assessment not found"), { statusCode: 404 });
    }

    if (assessment.currentPhase === "NOT_STARTED") {
      await this.deps.repos.assessments.updatePhase(assessmentId, "NAME_CAPTURE");
      await this.deps.repos.assessments.updateStatus(assessmentId, "IN_PROGRESS");

      const existingMessages =
        await this.deps.repos.chatMessages.listByAssessment(assessmentId);
      const hasConversation = existingMessages.some((message) =>
        isUserVisibleChatMessage(message.role),
      );
      if (!hasConversation) {
        await this.deps.repos.chatMessages.append({
          assessmentId,
          role: "assistant",
          content: NAME_CAPTURE_GREETING_MESSAGE,
          phase: "NAME_CAPTURE",
        });
      }

      this.logger.info(
        { assessmentId, phase: "NAME_CAPTURE" },
        "orchestrator session started",
      );
      return {
        phase: "NAME_CAPTURE",
        agentId: assessment.agentId ?? undefined,
        started: true,
      };
    }

    return {
      phase: assessment.currentPhase,
      agentId: assessment.agentId ?? undefined,
      started: false,
    };
  }

  async handleUserMessage(
    input: HandleUserMessageInput,
  ): Promise<OrchestratorTurnResult> {
    const bootstrap = await this.bootstrapSession(input.assessmentId, input.userId);
    const assessment = await this.deps.repos.assessments.getById(input.assessmentId);
    if (!assessment) {
      throw Object.assign(new Error("Assessment not found"), { statusCode: 404 });
    }

    const contextRow = await this.deps.repos.assessments.getContext(input.assessmentId);
    const context: AssessmentContext = {
      userName: contextRow?.userName ?? undefined,
      role: contextRow?.role ?? undefined,
      seniorityLevel: contextRow?.seniorityLevel ?? undefined,
      quarterlyPriorities: contextRow?.quarterlyPriorities ?? undefined,
    };
    const taskRows = await this.deps.repos.tasks.listByAssessment(input.assessmentId);
    const tasks = taskRows.map(dbTaskToRecord);
    let phase = bootstrap.phase;

    if (phase === "COMPLETE") {
      throw Object.assign(new Error("Assessment is already complete"), {
        statusCode: 400,
      });
    }

    let agentId = assessment.agentId ?? undefined;
    const persistAgentId = async (newAgentId: string) => {
      agentId = newAgentId;
      await this.deps.repos.assessments.setAgentId(input.assessmentId, newAgentId);
    };

    if (isCoachingInterviewPhase(phase)) {
      return this.runCoachingTurn({
        ...input,
        phase,
        context,
        tasks,
        agentId,
        persistAgentId,
      });
    }

    if (phase === "RECOMMENDATIONS") {
      return this.runPostInterviewTurn({
        ...input,
        phase,
        context,
        tasks,
        agentId,
        persistAgentId,
      });
    }

    if (phase === "MATRIX_REVIEW" || phase === "FEEDBACK_LOOP") {
      return this.runFeedbackTurn({
        ...input,
        phase,
        context,
        tasks,
        agentId,
        persistAgentId,
      });
    }

    throw Object.assign(new Error(`Unsupported phase: ${phase}`), {
      statusCode: 400,
    });
  }

  async injectAggregatorNudge(
    assessmentId: string,
    userId: string,
  ): Promise<string | null> {
    const assessment = await this.deps.repos.assessments.getById(assessmentId);
    if (!assessment || assessment.userId !== userId) {
      return null;
    }

    const contextRow = await this.deps.repos.assessments.getContext(assessmentId);
    const taskRows = await this.deps.repos.tasks.listByAssessment(assessmentId);
    const manualTasks = taskRows
      .filter((task) => task.source === "manual")
      .map((task) => ({
        title: task.title,
        description: task.description ?? undefined,
        notes: task.description ?? undefined,
      }));

    if (manualTasks.length === 0) {
      return null;
    }

    const result = runAggregator({
      manualTasks,
      context: {
        userName: contextRow?.userName ?? undefined,
      },
    });

    await this.deps.repos.chatMessages.append({
      assessmentId,
      role: "system",
      content: result.output.nudgeMessage,
      phase: assessment.currentPhase,
      metadata: { promptVersion: result.promptVersion },
    });

    return result.output.nudgeMessage;
  }

  private async runCoachingTurn(params: {
    assessmentId: string;
    userId: string;
    userMessage: string;
    phase: CoachingInterviewPhase;
    context: AssessmentContext;
    tasks: TaskRecord[];
    agentId?: string;
    persistAgentId: (agentId: string) => Promise<void>;
    onToken?: (token: string) => void;
  }): Promise<OrchestratorTurnResult> {
    const coachingRunner =
      this.deps.coachingRunnerFactory?.(params.onToken) ??
      createCoachingRunner({
        repos: this.deps.repos,
        apiKey: this.deps.apiKey,
        onToken: params.onToken,
        llmClient: this.deps.llmClientFactory?.(
          params.agentId,
          params.persistAgentId,
          params.onToken,
        ),
      });

    const learningContext = await buildLearningContext(
      this.deps.repos,
      params.userId,
    );

    const turn = await coachingRunner.runTurn({
      assessmentId: params.assessmentId,
      userId: params.userId,
      phase: params.phase,
      userMessage: params.userMessage,
      context: params.context,
      tasks: params.tasks,
      agentId: params.agentId,
      learningContextBlock: learningContext.promptBlock || undefined,
    });

    this.logPhaseRun(params.assessmentId, params.phase, turn.runId, turn.agentId);

    let phase: AssessmentPhase = params.phase;
    let phaseTransitioned = false;
    let matrix: MatrixPayload | undefined;

    if (params.phase === "TASK_SCORING") {
      matrix = await syncAssessmentMatrix(this.deps.repos, params.assessmentId);
    }

    if (turn.phaseComplete) {
      const freshState = await this.loadInterviewState(params.assessmentId);
      const validation = validatePhaseComplete(
        params.phase,
        freshState.context,
        freshState.tasks,
      );
      if (!validation.ok) {
        this.logger.warn?.(
          { assessmentId: params.assessmentId, phase: params.phase, reason: validation.reason },
          "phase advance blocked — staying in current phase",
        );
        const blockedHint =
          params.phase === "TASK_SCORING"
            ? "\n\nBefore we move to matrix review, I still need scores for every task — which ones should we tackle next?"
            : "";
        return {
          assistantText: `${turn.assistantText}${blockedHint}`,
          phase: params.phase,
          phaseTransitioned: false,
          runId: turn.runId,
          agentId: turn.agentId,
          promptVersion: turn.promptVersion,
          matrix,
        };
      }

      if (requiresGraphingHandoff(params.phase)) {
        matrix = await this.runGraphingHandoff(
          params.assessmentId,
          freshState.context,
          freshState.tasks,
          turn.agentId,
        );
        phase = "MATRIX_REVIEW";
        phaseTransitioned = true;
        await this.deps.repos.assessments.updatePhase(params.assessmentId, phase);
      } else {
        const nextInterview = getNextInterviewPhase(params.phase);
        const next = nextInterview ?? getNextPhase(params.phase);
        if (next) {
          phase = next;
          phaseTransitioned = true;
          await this.deps.repos.assessments.updatePhase(params.assessmentId, phase);
        }
      }
    }

    let followUpAssistantText: string | undefined;
    if (phaseTransitioned && isCoachingInterviewPhase(phase)) {
      const openingState = await this.loadInterviewState(params.assessmentId);
      const openingTurn = await coachingRunner.runTurn({
        assessmentId: params.assessmentId,
        userId: params.userId,
        phase,
        userMessage: PHASE_OPENING_USER_MESSAGE,
        context: openingState.context,
        tasks: openingState.tasks,
        agentId: turn.agentId,
        learningContextBlock: learningContext.promptBlock || undefined,
        openingTurn: true,
      });
      followUpAssistantText = openingTurn.assistantText;
    }

    return {
      assistantText: turn.assistantText,
      followUpAssistantText,
      phase,
      previousPhase: phaseTransitioned ? params.phase : undefined,
      phaseTransitioned,
      runId: turn.runId,
      agentId: turn.agentId,
      matrix,
      promptVersion: turn.promptVersion,
    };
  }

  private async runPostInterviewTurn(params: {
    assessmentId: string;
    userId: string;
    userMessage: string;
    phase: AssessmentPhase;
    context: AssessmentContext;
    tasks: TaskRecord[];
    agentId?: string;
    persistAgentId: (agentId: string) => Promise<void>;
    onToken?: (token: string) => void;
  }): Promise<OrchestratorTurnResult> {
    const llmClient =
      this.deps.llmClientFactory?.(
        params.agentId,
        params.persistAgentId,
        params.onToken,
      ) ??
      (await import("../coaching/llm-client.js")).createLlmClient({
        apiKey: this.deps.apiKey,
        agentId: params.agentId,
        onAgentCreated: (id) => params.persistAgentId(id),
      });

    await this.deps.repos.chatMessages.append({
      assessmentId: params.assessmentId,
      role: "user",
      content: params.userMessage,
      phase: params.phase,
    });

    const systemPrompt = buildPostInterviewRunPrompt(params.phase, {
      ...params.context,
      currentPhase: params.phase,
    });

    let assistantText = "";
    let runId: string | undefined;
    let resolvedAgentId = params.agentId;

    if (llmClient.stream) {
      for await (const event of llmClient.stream({
        systemPrompt,
        userMessage: params.userMessage,
      })) {
        if (event.type === "token") {
          assistantText += event.text;
          params.onToken?.(event.text);
        } else {
          assistantText = event.result.text || assistantText;
          runId = event.result.runId;
          resolvedAgentId = event.result.agentId ?? resolvedAgentId;
        }
      }
    } else {
      const result = await llmClient.send({
        systemPrompt,
        userMessage: params.userMessage,
      });
      assistantText = result.text;
      runId = result.runId;
      resolvedAgentId = result.agentId ?? resolvedAgentId;
      params.onToken?.(assistantText);
    }

    this.logPhaseRun(params.assessmentId, params.phase, runId, resolvedAgentId);

    await this.deps.repos.chatMessages.append({
      assessmentId: params.assessmentId,
      role: "assistant",
      content: assistantText,
      phase: params.phase,
      metadata: { promptVersion: PROMPT_VERSION, runId },
    });

    let phase = params.phase;
    let phaseTransitioned = false;

    const structured = extractStructuredPhaseOutput(params.phase, assistantText);
    const userConfirmed = isUserConfirmation(params.userMessage);

    if (params.phase === "RECOMMENDATIONS") {
      if (structured?.recommendations) {
        await persistRecommendations(this.deps.repos, {
          assessmentId: params.assessmentId,
          recommendations: structured.recommendations.map((rec) => ({
            taskId: rec.taskId,
            type: rec.type,
            body: rec.body,
          })),
        });
        phase = "FEEDBACK_LOOP";
        phaseTransitioned = true;
        await this.deps.repos.assessments.updatePhase(params.assessmentId, phase);
      } else if (userConfirmed) {
        phase = "FEEDBACK_LOOP";
        phaseTransitioned = true;
        await this.deps.repos.assessments.updatePhase(params.assessmentId, phase);
      }
    }

    return {
      assistantText,
      phase,
      previousPhase: phaseTransitioned ? params.phase : undefined,
      phaseTransitioned,
      runId,
      agentId: resolvedAgentId,
      promptVersion: PROMPT_VERSION,
    };
  }

  private async runGraphingHandoff(
    assessmentId: string,
    _context: AssessmentContext,
    _tasks: TaskRecord[],
    _agentId?: string,
  ): Promise<MatrixPayload> {
    const matrix = await syncAssessmentMatrix(this.deps.repos, assessmentId);

    await this.deps.repos.chatMessages.append({
      assessmentId,
      role: "system",
      content: "Matrix generated from scored tasks.",
      phase: "MATRIX_REVIEW",
    });

    return matrix;
  }

  private async runFeedbackTurn(params: {
    assessmentId: string;
    userId: string;
    userMessage: string;
    phase: "MATRIX_REVIEW" | "FEEDBACK_LOOP";
    context: AssessmentContext;
    tasks: TaskRecord[];
    agentId?: string;
    persistAgentId: (agentId: string) => Promise<void>;
    onToken?: (token: string) => void;
  }): Promise<OrchestratorTurnResult> {
    const feedbackPhase = assessmentPhaseToFeedbackPhase(params.phase);
    const llmClient =
      this.deps.llmClientFactory?.(
        params.agentId,
        params.persistAgentId,
        params.onToken,
      ) ??
      (await import("../coaching/llm-client.js")).createLlmClient({
        apiKey: this.deps.apiKey,
        agentId: params.agentId,
        onAgentCreated: (id) => params.persistAgentId(id),
      });

    const feedbackRunner =
      this.deps.feedbackRunnerFactory?.(params.onToken) ??
      createFeedbackRunner({
        apiKey: this.deps.apiKey,
        llmClient,
        onToken: params.onToken,
      });

    await this.deps.repos.chatMessages.append({
      assessmentId: params.assessmentId,
      role: "user",
      content: params.userMessage,
      phase: params.phase,
    });

    let matrix: MatrixPayload | undefined;
    let recommendations: Recommendation[] | undefined;
    let existingOutcomeRecommendationIds: string[] | undefined;

    if (feedbackPhase === "MATRIX_SATISFACTION") {
      const taskRows = await this.deps.repos.tasks.listByAssessment(
        params.assessmentId,
      );
      matrix = buildMatrixPayload(taskRows);
    } else {
      const recRows = await this.deps.repos.recommendations.listByAssessment(
        params.assessmentId,
      );
      recommendations = recRows.map(mapDbRecommendation);
      const outcomeRows = await this.deps.repos.outcomeLogs.listByAssessment(
        params.assessmentId,
      );
      existingOutcomeRecommendationIds = outcomeRows.map(
        (outcome) => outcome.recommendationId,
      );
    }

    const result = await feedbackRunner.run({
      phase: feedbackPhase,
      userName: params.context.userName,
      userMessage: params.userMessage,
      assessmentId: params.assessmentId,
      agentId: params.agentId,
      matrix,
      recommendations,
      existingOutcomeRecommendationIds,
    });

    this.logPhaseRun(
      params.assessmentId,
      params.phase,
      result.runId,
      result.agentId,
    );

    await this.deps.repos.chatMessages.append({
      assessmentId: params.assessmentId,
      role: "assistant",
      content: result.assistantText,
      phase: params.phase,
      metadata: { promptVersion: result.promptVersion, runId: result.runId },
    });

    let phase: AssessmentPhase = params.phase;
    let phaseTransitioned = false;
    const userConfirmed = isUserConfirmation(params.userMessage);

    if (feedbackPhase === "MATRIX_SATISFACTION") {
      const output = result.structuredOutput as MatrixSatisfactionOutput;
      if (output.learningHints?.length) {
        await persistLearningHints(
          this.deps.repos,
          params.userId,
          output.learningHints,
          params.assessmentId,
        );
      }
      if (output.matrixSatisfied || userConfirmed) {
        phase = "RECOMMENDATIONS";
        phaseTransitioned = true;
        await this.deps.repos.assessments.updatePhase(params.assessmentId, phase);
      }
    } else {
      const output = result.structuredOutput as OutcomeDiscussionOutput;
      if (output.outcomes?.length) {
        await persistOutcomes(this.deps.repos, {
          assessmentId: params.assessmentId,
          userId: params.userId,
          outcomes: output.outcomes,
          learningHints: output.learningHints,
        });
      } else if (output.learningHints?.length) {
        await persistLearningHints(
          this.deps.repos,
          params.userId,
          output.learningHints,
          params.assessmentId,
        );
      }
      if (output.outcomesComplete || userConfirmed) {
        phase = "COMPLETE";
        phaseTransitioned = true;
        await this.deps.repos.assessments.updatePhase(params.assessmentId, phase);
        await this.deps.repos.assessments.updateStatus(
          params.assessmentId,
          "COMPLETE",
          new Date(),
        );
      }
    }

    return {
      assistantText: result.assistantText,
      phase,
      previousPhase: phaseTransitioned ? params.phase : undefined,
      phaseTransitioned,
      runId: result.runId,
      agentId: result.agentId,
      promptVersion: result.promptVersion,
    };
  }

  private async loadInterviewState(assessmentId: string): Promise<{
    context: AssessmentContext;
    tasks: TaskRecord[];
  }> {
    const contextRow = await this.deps.repos.assessments.getContext(assessmentId);
    const taskRows = await this.deps.repos.tasks.listByAssessment(assessmentId);
    return {
      context: {
        userName: contextRow?.userName ?? undefined,
        role: contextRow?.role ?? undefined,
        seniorityLevel: contextRow?.seniorityLevel ?? undefined,
        quarterlyPriorities: contextRow?.quarterlyPriorities ?? undefined,
      },
      tasks: taskRows.map(dbTaskToRecord),
    };
  }

  private logPhaseRun(
    assessmentId: string,
    phase: AssessmentPhase,
    runId?: string,
    agentId?: string,
  ): void {
    this.logger.info(
      { assessmentId, phase, runId, agentId },
      "orchestrator phase run",
    );
  }
}

function isCoachingInterviewPhase(
  phase: AssessmentPhase,
): phase is CoachingInterviewPhase {
  return (
    phase === "NAME_CAPTURE" ||
    phase === "ROLE_CAPTURE" ||
    phase === "PRIORITIES_CAPTURE" ||
    phase === "TASK_COLLECTION" ||
    phase === "TASK_SCORING"
  );
}

function extractStructuredPhaseOutput(
  phase: AssessmentPhase,
  assistantText: string,
):
  | { matrixReviewComplete?: true; recommendations?: RecommendationsOutput["recommendations"]; assessmentComplete?: true }
  | null {
  const jsonCandidate = extractJsonCandidate(assistantText);
  if (!jsonCandidate) {
    return null;
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as unknown;
    if (phase === "MATRIX_REVIEW") {
      const result = MatrixReviewOutputSchema.safeParse(parsed);
      return result.success ? result.data : null;
    }
    if (phase === "RECOMMENDATIONS") {
      const feedbackResult = FeedbackRecommendationsOutputSchema.safeParse(parsed);
      if (feedbackResult.success) {
        return feedbackResult.data;
      }
      const result = RecommendationsOutputSchema.safeParse(parsed);
      return result.success ? result.data : null;
    }
  } catch {
    return null;
  }

  return null;
}

type RecommendationsOutput = import("./schemas.js").RecommendationsOutput;

function assessmentPhaseToFeedbackPhase(
  phase: "MATRIX_REVIEW" | "FEEDBACK_LOOP",
): FeedbackPhase {
  return phase === "MATRIX_REVIEW" ? "MATRIX_SATISFACTION" : "OUTCOME_DISCUSSION";
}

export function createOrchestratorRunner(
  deps: OrchestratorRunnerDeps,
): OrchestratorRunner {
  return new OrchestratorRunner(deps);
}

export {
  getNextPhase,
  validatePhaseComplete,
  canTransition,
  PHASE_ORDER,
} from "./state-machine.js";
