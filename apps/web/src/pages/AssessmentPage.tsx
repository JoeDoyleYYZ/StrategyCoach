import { useCallback, useEffect, useState } from "react";

import { Link, useParams } from "react-router-dom";

import type { AssessmentPhase, AssessmentState, MatrixPayload } from "@strategy-coach/shared";

import { api, ApiError } from "../api/client";

import { AssessmentReviewView } from "../components/AssessmentReviewView";

import { CoachingChat } from "../components/CoachingChat";

import { demoMatrixPayload, MatrixChart } from "../components/MatrixChart";

import { TaskListEditor } from "../components/TaskListEditor";



export function AssessmentPage() {

  const { id } = useParams<{ id: string }>();

  const [assessment, setAssessment] = useState<AssessmentState | null>(null);

  const [matrix, setMatrix] = useState<MatrixPayload | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);



  const loadAssessment = useCallback(async () => {

    if (!id) return;

    setLoading(true);

    setError(null);

    try {

      const state = await api.getAssessment(id);

      setAssessment(state);

      if (state.matrix) {

        setMatrix(state.matrix);

      } else {

        try {

          const matrixData = await api.getMatrix(id);

          setMatrix(matrixData);

        } catch {

          setMatrix(null);

        }

      }

    } catch (err) {

      setError(err instanceof ApiError ? err.message : "Failed to load assessment");

    } finally {

      setLoading(false);

    }

  }, [id]);



  useEffect(() => {

    void loadAssessment();

  }, [loadAssessment]);



  function handlePhaseChange(phase: AssessmentPhase) {

    setAssessment((prev) => (prev ? { ...prev, currentPhase: phase } : prev));

  }



  function handleTasksChange(tasks: AssessmentState["tasks"]) {

    setAssessment((prev) => (prev ? { ...prev, tasks } : prev));

  }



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

    const matrixData = matrix ?? demoMatrixPayload();

    return (

      <div className="assessment-layout">

        <Link to="/history" className="text-link back-link page-card">

          ← History

        </Link>

        <AssessmentReviewView
          assessmentId={id}
          assessment={assessment}
          matrix={matrixData}
          recommendations={assessment.recommendations ?? []}
          outcomes={assessment.outcomes ?? []}
          onExport={handleExport}
          exporting={exporting}
          onMatrixChange={setMatrix}
        />

      </div>

    );

  }



  const showMatrix =

    assessment.currentPhase === "MATRIX_REVIEW" ||

    assessment.currentPhase === "RECOMMENDATIONS" ||

    assessment.currentPhase === "FEEDBACK_LOOP";



  const matrixData = matrix ?? (showMatrix ? demoMatrixPayload() : null);



  return (

    <div className="assessment-layout">

      <header className="assessment-header page-card">

        <div>

          <Link to="/" className="text-link back-link">

            ← Dashboard

          </Link>

          <h1>{assessment.quarterLabel} assessment</h1>

        </div>

      </header>



      <div className="assessment-grid">

        <section className="assessment-main page-card">

          <CoachingChat

            assessmentId={id}

            currentPhase={assessment.currentPhase}

            initialMessages={assessment.messages}

            onPhaseChange={handlePhaseChange}

          />

        </section>



        <TaskListEditor

          assessmentId={id}

          tasks={assessment.tasks}

          onTasksChange={handleTasksChange}

        />

      </div>



      {matrixData && (

        <section className="page-card matrix-section">

          <h2>Strategic matrix</h2>

          <p className="panel-lead">

            Strategic-ness × Relevance — horizon colors from shared constants.

          </p>

          <MatrixChart

            payload={matrixData}

            draggable={assessment.currentPhase === "MATRIX_REVIEW"}

          />

        </section>

      )}

    </div>

  );

}

