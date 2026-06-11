import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type AssessmentSummary } from "../api/client";
import { AssessmentHistoryList } from "../components/AssessmentHistoryList";

export function HistoryPage() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAssessments();
      setAssessments(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteAssessment(id);
      setAssessments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete session");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-card history-page">
      <h1>History</h1>
      <p className="page-lead">
        Browse past coaching sessions. Open one to review chat, matrix, and
        recommendations, or delete sessions you no longer need.
      </p>

      {error && <p className="form-error">{error}</p>}

      {loading ? (
        <p className="loading-state">Loading history…</p>
      ) : (
        <AssessmentHistoryList
          assessments={assessments}
          resumeHref={(id) => `/assessment/${id}`}
          emptyMessage="No coaching sessions yet. Start one from the dashboard."
          onDelete={handleDelete}
          deletingId={deletingId}
        />
      )}
    </div>
  );
}
