import { Link } from "react-router-dom";
import type { AssessmentSummary } from "../api/client";
import { formatPhase, formatStatus } from "../utils/phaseLabels";

interface AssessmentHistoryListProps {
  assessments: AssessmentSummary[];
  resumeHref: (id: string) => string;
  emptyMessage?: string;
  onDelete?: (id: string) => void | Promise<void>;
  deletingId?: string | null;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function AssessmentHistoryList({
  assessments,
  resumeHref,
  emptyMessage = "No assessments yet. Start your first quarter from the dashboard.",
  onDelete,
  deletingId = null,
}: AssessmentHistoryListProps) {
  if (assessments.length === 0) {
    return <p className="empty-state">{emptyMessage}</p>;
  }

  return (
    <ul className="assessment-list">
      {assessments.map((a) => (
        <li key={a.id} className="assessment-list-item">
          <div className="assessment-list-main">
            <strong>{a.quarterLabel}</strong>
            <span className={`status-badge status-${a.status.toLowerCase()}`}>
              {formatStatus(a.status)}
            </span>
          </div>
          <div className="assessment-list-meta">
            <span>{formatPhase(a.currentPhase)}</span>
            <span>Updated {formatDate(a.updatedAt ?? a.createdAt)}</span>
          </div>
          <div className="assessment-list-actions">
            {a.status !== "COMPLETE" ? (
              <Link to={resumeHref(a.id)} className="btn btn-sm btn-primary">
                Resume
              </Link>
            ) : (
              <Link to={resumeHref(a.id)} className="btn btn-sm btn-secondary">
                Review
              </Link>
            )}
            {onDelete && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                disabled={deletingId === a.id}
                onClick={() => {
                  const label = a.quarterLabel;
                  const confirmed = window.confirm(
                    `Delete the ${label} coaching session? This cannot be undone.`,
                  );
                  if (confirmed) {
                    void onDelete(a.id);
                  }
                }}
              >
                {deletingId === a.id ? "Deleting…" : "Delete"}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
