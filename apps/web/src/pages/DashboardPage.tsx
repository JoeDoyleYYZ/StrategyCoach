import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, type AssessmentSummary } from "../api/client";
import { AssessmentHistoryList } from "../components/AssessmentHistoryList";
import { useAuth } from "../context/AuthContext";
import { currentQuarterLabel } from "../utils/phaseLabels";

export function DashboardPage() {
  const { user } = useAuth();
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [quarterLabel, setQuarterLabel] = useState(currentQuarterLabel());

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAssessments();
      setAssessments(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load assessments");
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssessments();
  }, [loadAssessments]);

  async function handleStartQuarter(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await api.createAssessment({ quarterLabel: quarterLabel.trim() });
      window.location.href = `/assessment/${created.id}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create assessment");
      setCreating(false);
    }
  }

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

  const inProgress = assessments.filter((a) => a.status !== "COMPLETE");

  return (
    <div className="page-card dashboard-page">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="page-lead">
            Welcome{user?.name ? `, ${user.name}` : ""}. Manage your quarterly strategic
            focus assessments.
          </p>
        </div>
      </header>

      {error && <p className="form-error">{error}</p>}

      <section className="dashboard-section">
        <h2>Start new quarter</h2>
        <form className="inline-form" onSubmit={handleStartQuarter}>
          <label htmlFor="quarter">Quarter label</label>
          <input
            id="quarter"
            value={quarterLabel}
            onChange={(e) => setQuarterLabel(e.target.value)}
            placeholder="2026-Q2"
            required
          />
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? "Creating…" : "Start assessment"}
          </button>
        </form>
      </section>

      {inProgress.length > 0 && (
        <section className="dashboard-section">
          <h2>Continue in progress</h2>
          <ul className="resume-links">
            {inProgress.map((a) => (
              <li key={a.id}>
                <Link to={`/assessment/${a.id}`} className="resume-link">
                  Resume {a.quarterLabel}
                  <span className="resume-link-meta">{a.currentPhase.replace(/_/g, " ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="dashboard-section">
        <div className="section-header-row">
          <h2>Your assessments</h2>
          <Link to="/history" className="text-link">
            View all history →
          </Link>
        </div>
        {loading ? (
          <p className="loading-state">Loading assessments…</p>
        ) : (
          <AssessmentHistoryList
            assessments={assessments}
            resumeHref={(id) => `/assessment/${id}`}
            onDelete={handleDelete}
            deletingId={deletingId}
          />
        )}
      </section>
    </div>
  );
}
