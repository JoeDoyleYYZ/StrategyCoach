import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type AssessmentSummary } from "../api/client";
import { AssessmentHistoryList } from "../components/AssessmentHistoryList";

export function HistoryPage() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="page-card history-page">
      <h1>History</h1>
      <p className="page-lead">
        Browse past quarterly assessments. Open a completed quarter to review chat,
        matrix, recommendations, and outcomes.
      </p>

      {error && <p className="form-error">{error}</p>}

      {loading ? (
        <p className="loading-state">Loading history…</p>
      ) : (
        <AssessmentHistoryList
          assessments={assessments}
          resumeHref={(id) => `/assessment/${id}`}
          emptyMessage="No completed assessments yet. Finish your first quarter to see it here."
        />
      )}

    </div>
  );
}
