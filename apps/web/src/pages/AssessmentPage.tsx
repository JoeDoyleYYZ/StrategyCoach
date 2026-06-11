import { useCallback, useEffect, useRef, useState } from "react";

import { Link, useParams } from "react-router-dom";

import type { AssessmentPhase, AssessmentState, MatrixPayload, TaskRecord } from "@strategy-coach/shared";

import { api, ApiError } from "../api/client";

import { AssessmentReviewView } from "../components/AssessmentReviewView";

import { CoachingChat, type CoachingChatHandle } from "../components/CoachingChat";

import { MatrixChart, emptyMatrixPayload } from "../components/MatrixChart";

import { RecommendationsTable } from "../components/RecommendationsTable";

import { AssessmentTabPanels } from "../components/AssessmentTabPanels";
import type { AssessmentTab } from "../components/assessment-tabs";

function taskIsScored(task: TaskRecord): boolean {
  return (
    task.horizon != null &&
    task.strategicness !== undefined &&
    task.relevance !== undefined
  );
}

function phaseShowsMatrix(phase: AssessmentPhase): boolean {
  return (
    phase === "TASK_SCORING" ||
    phase === "MATRIX_REVIEW" ||
    phase === "RECOMMENDATIONS" ||
    phase === "FEEDBACK_LOOP"
  );
}

function phaseShowsRecommendations(phase: AssessmentPhase): boolean {
  return phase === "RECOMMENDATIONS" || phase === "FEEDBACK_LOOP";
}

export function AssessmentPage() {
  const { id } = useParams<{ id: string }>();

  const [assessment, setAssessment] = useState<AssessmentState | null>(null);
  const [matrix, setMatrix] = useState<MatrixPayload | null>(null);
  const [activeTab, setActiveTab] = useState<AssessmentTab>("interview");
  const [matrixAdjustError, setMatrixAdjustError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const chatRef = useRef<CoachingChatHandle>(null);
  const panelsRef = useRef<HTMLDivElement>(null);

  const scrollPanelsIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      panelsRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    });
  }, []);

  const returnToInterview = useCallback(() => {
    setActiveTab("interview");
    scrollPanelsIntoView();
    window.setTimeout(() => chatRef.current?.scrollToLatest(), 0);
    window.setTimeout(() => chatRef.current?.scrollToLatest(), 100);
    window.setTimeout(() => chatRef.current?.scrollToLatest(), 300);
  }, [scrollPanelsIntoView]);

  const showMatrixView = useCallback(() => {
    setActiveTab("matrix");
    scrollPanelsIntoView();
  }, [scrollPanelsIntoView]);

  const showRecommendationsView = useCallback(() => {
    setActiveTab("recommendations");
    scrollPanelsIntoView();
  }, [scrollPanelsIntoView]);

  const loadAssessment = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    setError(null);

    try {
      const state = await api.getAssessment(id);
      setAssessment(state);

      if (state.matrix?.tasks.length) {
        setMatrix(state.matrix);
      } else {
        try {
          const matrixData = await api.getMatrix(id);
          setMatrix(matrixData);
        } catch {
          setMatrix(state.matrix ?? null);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load assessment");
    } finally {
      setLoading(false);
    }
  }, [id]);

  const refreshAssessmentState = useCallback(async () => {
    if (!id) return null;

    try {
      const state = await api.getAssessment(id);
      setAssessment(state);
      if (state.matrix?.tasks.length) {
        setMatrix(state.matrix);
      }
      return state;
    } catch {
      return null;
    }
  }, [id]);

  useEffect(() => {
    void loadAssessment();
  }, [loadAssessment]);

  const handlePhaseChange = useCallback(
    (phase: AssessmentPhase) => {
      setAssessment((prev) => (prev ? { ...prev, currentPhase: phase } : prev));
      if (phase === "FEEDBACK_LOOP" || phase === "RECOMMENDATIONS") {
        void refreshAssessmentState().then((state) => {
          if (state?.recommendations?.length) {
            showRecommendationsView();
          }
        });
      }
    },
    [refreshAssessmentState, showRecommendationsView],
  );

  const handleMatrixPointMove = useCallback(
    async (taskId: string, x: number, y: number) => {
      if (!id) return;
      setMatrixAdjustError(null);
      const previous = matrix;
      try {
        const updated = await api.adjustMatrix(id, taskId, x, y);
        setMatrix(updated);
      } catch {
        setMatrix(previous);
        setMatrixAdjustError("Could not save matrix position. Try again.");
      }
    },
    [id, matrix],
  );

  async function handleExport() {
    if (!id) return;

    setExporting(true);

    try {
      await api.exportAssessment(id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  if (!id) {
    return (
      <div className="page-card">
        <h1>Assessment</h1>
        <p>Select an assessment from the dashboard or start a new quarter.</p>
        <Link to="/" className="btn btn-primary">
          Go to dashboard
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="page-card loading-state">
        <p>Loading assessment…</p>
      </div>
    );
  }

  if (error || !assessment) {
    return (
      <div className="page-card">
        <h1>Assessment</h1>
        <p className="form-error">{error ?? "Assessment not found"}</p>
        <Link to="/" className="btn btn-secondary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (assessment.status === "COMPLETE") {
    const matrixData = matrix ?? assessment.matrix ?? null;

    return (
      <div className="assessment-layout">
        <Link to="/history" className="text-link back-link page-card">
          ← History
        </Link>
        <AssessmentReviewView
          assessmentId={id}
          assessment={assessment}
          matrix={
            matrixData ?? {
              tasks: [],
              axisLabels: assessment.matrix?.axisLabels ?? { x: "Strategic-ness", y: "Relevance" },
              legend: assessment.matrix?.legend ?? {},
            }
          }
          recommendations={assessment.recommendations ?? []}
          outcomes={assessment.outcomes ?? []}
          onExport={handleExport}
          exporting={exporting}
          onMatrixChange={setMatrix}
        />
      </div>
    );
  }

  const plottedMatrix = matrix ?? assessment.matrix ?? null;
  const hasPlottedTasks = (plottedMatrix?.tasks.length ?? 0) > 0;
  const hasScoredTasks = assessment.tasks.some(taskIsScored);
  const recommendations = assessment.recommendations ?? [];
  const showMatrixTab =
    assessment.tasks.length > 0 &&
    (phaseShowsMatrix(assessment.currentPhase) || hasScoredTasks || hasPlottedTasks);
  const showRecommendationsTab =
    recommendations.length > 0 || phaseShowsRecommendations(assessment.currentPhase);
  const showSecondaryTabs = showMatrixTab || showRecommendationsTab;
  const matrixDraggable = hasPlottedTasks && phaseShowsMatrix(assessment.currentPhase);
  const matrixPayload = plottedMatrix ?? emptyMatrixPayload();

  return (
    <div className="assessment-layout">
      <header className="assessment-header page-card">
        <div>
          <Link to="/" className="text-link back-link">
            ← Dashboard
          </Link>
          <h1>{assessment.quarterLabel} assessment</h1>
        </div>

        {showSecondaryTabs && (
          <nav className="assessment-tabs" aria-label="Assessment views">
            <button
              type="button"
              className={`assessment-tab${activeTab === "interview" ? " assessment-tab--active" : ""}`}
              onClick={returnToInterview}
            >
              Interview
            </button>
            {showMatrixTab && (
              <button
                type="button"
                className={`assessment-tab${activeTab === "matrix" ? " assessment-tab--active" : ""}`}
                onClick={showMatrixView}
              >
                Strategic matrix
                {hasPlottedTasks ? ` (${plottedMatrix!.tasks.length})` : ""}
              </button>
            )}
            {showRecommendationsTab && (
              <button
                type="button"
                className={`assessment-tab${activeTab === "recommendations" ? " assessment-tab--active" : ""}`}
                onClick={showRecommendationsView}
              >
                Recommendations
                {recommendations.length > 0 ? ` (${recommendations.length})` : ""}
              </button>
            )}
          </nav>
        )}
      </header>

      <AssessmentTabPanels
        panelsRef={panelsRef}
        activeTab={activeTab}
        showMatrix={showMatrixTab}
        showRecommendations={showRecommendationsTab}
        interview={
          <CoachingChat
            ref={chatRef}
            assessmentId={id}
            currentPhase={assessment.currentPhase}
            initialMessages={assessment.messages}
            isActive={activeTab === "interview"}
            onPhaseChange={handlePhaseChange}
            onMatrixReady={async (matrixPayload) => {
              setMatrix(matrixPayload as MatrixPayload);
              if ((matrixPayload as MatrixPayload).tasks?.length) {
                showMatrixView();
              }
              void refreshAssessmentState();
            }}
          />
        }
        matrix={
          <>
            <div className="matrix-tab-header">
              <div>
                <h2>Strategic matrix</h2>
                <p className="panel-lead">
                  Strategic-ness × Relevance — drag markers to refine placement.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={returnToInterview}
              >
                Back to interview
              </button>
            </div>
            {matrixAdjustError && <p className="form-error">{matrixAdjustError}</p>}
            <MatrixChart
              payload={matrixPayload}
              size="large"
              draggable={matrixDraggable}
              onPointMove={handleMatrixPointMove}
            />
          </>
        }
        recommendations={
          <>
            <div className="matrix-tab-header">
              <div>
                <h2>Recommendations</h2>
                <p className="panel-lead">
                  Actionable next steps from your matrix — delegate, automate, focus, or defer.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={returnToInterview}
              >
                Back to interview
              </button>
            </div>
            <RecommendationsTable
              recommendations={recommendations}
              tasks={assessment.tasks}
            />
          </>
        }
      />
    </div>
  );
}
