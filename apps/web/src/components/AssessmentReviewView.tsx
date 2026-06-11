import { useCallback, useState } from "react";
import type {
  AssessmentState,
  MatrixPayload,
  OutcomeLog,
  Recommendation,
} from "@strategy-coach/shared";
import { api } from "../api/client";
import { MatrixChart } from "./MatrixChart";

interface AssessmentReviewViewProps {
  assessmentId: string;
  assessment: AssessmentState;
  matrix: MatrixPayload;
  recommendations: Recommendation[];
  outcomes: OutcomeLog[];
  onExport?: () => void;
  exporting?: boolean;
  onMatrixChange?: (matrix: MatrixPayload) => void;
}

function formatOutcomeStatus(status: OutcomeLog["status"]): string {
  return status.replace(/_/g, " ");
}

export function AssessmentReviewView({
  assessmentId,
  assessment,
  matrix,
  recommendations,
  outcomes,
  onExport,
  exporting = false,
  onMatrixChange,
}: AssessmentReviewViewProps) {
  const [matrixPayload, setMatrixPayload] = useState(matrix);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const handlePointMove = useCallback(
    async (taskId: string, x: number, y: number) => {
      setAdjustError(null);
      const previous = matrixPayload;
      try {
        const updated = await api.adjustMatrix(assessmentId, taskId, x, y);
        setMatrixPayload(updated);
        onMatrixChange?.(updated);
      } catch {
        setMatrixPayload(previous);
        setAdjustError("Could not save matrix position. Try again.");
      }
    },
    [assessmentId, matrixPayload, onMatrixChange],
  );

  const chatMessages =
    assessment.messages?.filter((m) => m.role !== "system") ?? [];

  return (
    <div className="review-view">
      <header className="review-header">
        <div>
          <h1>{assessment.quarterLabel} — review</h1>
          <p className="page-lead">
            Read-only replay from your saved assessment. Drag matrix markers to
            reflect on placement (changes are persisted).
          </p>
        </div>
        {onExport && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onExport}
            disabled={exporting}
          >
            {exporting ? "Exporting…" : "Export JSON"}
          </button>
        )}
      </header>

      <section className="page-card review-section">
        <h2>Conversation</h2>
        {chatMessages.length === 0 ? (
          <p className="empty-state">No chat messages recorded.</p>
        ) : (
          <ul className="review-chat-list">
            {chatMessages.map((message) => (
              <li
                key={message.id}
                className={`review-chat-item review-chat-${message.role}`}
              >
                <span className="review-chat-role">{message.role}</span>
                <p>{message.content}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="page-card review-section">
        <h2>Strategic matrix</h2>
        {adjustError && <p className="form-error">{adjustError}</p>}
        <MatrixChart
          payload={matrixPayload}
          draggable
          onPointMove={(taskId, x, y) => void handlePointMove(taskId, x, y)}
        />
      </section>

      <section className="page-card review-section">
        <h2>Tasks ({assessment.tasks.length})</h2>
        {assessment.tasks.length === 0 ? (
          <p className="empty-state">No tasks recorded.</p>
        ) : (
          <ul className="review-task-list">
            {assessment.tasks.map((task) => (
              <li key={task.id}>
                <strong>{task.title}</strong>
                <span className="review-task-meta">
                  {task.horizon.replace(/_/g, " ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="page-card review-section">
        <h2>Recommendations ({recommendations.length})</h2>
        {recommendations.length === 0 ? (
          <p className="empty-state">No recommendations recorded.</p>
        ) : (
          <ul className="review-rec-list">
            {recommendations.map((rec) => (
              <li key={rec.id} className="review-rec-card">
                <span className={`rec-type rec-type-${rec.type}`}>
                  {rec.type}
                </span>
                <p>{rec.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="page-card review-section">
        <h2>Outcomes ({outcomes.length})</h2>
        {outcomes.length === 0 ? (
          <p className="empty-state">No outcomes logged.</p>
        ) : (
          <ul className="review-outcome-list">
            {outcomes.map((outcome) => (
              <li key={outcome.id}>
                <span className="outcome-status">
                  {formatOutcomeStatus(outcome.status)}
                </span>
                {outcome.notes && <span> — {outcome.notes}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
