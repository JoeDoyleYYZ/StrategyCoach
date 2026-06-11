import { FormEvent, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function SignInPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("pilot@example.com");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? "/";

  if (user) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim());
      navigate(from, { replace: true });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.statusCode === 404
            ? "Dev sign-in endpoint not available yet. Start the API with auth routes enabled."
            : err.message
          : err instanceof Error
            ? err.message
            : "Sign-in failed";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="signin-page">
      <div className="signin-card page-card">
        <h1>Sign in</h1>
        <p className="signin-lead">
          Dev auth for pilot — enter your email to start a quarterly assessment.
        </p>

        <form onSubmit={handleSubmit} className="signin-form">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="you@company.com"
          />

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Signing in…" : "Continue"}
          </button>
        </form>

        <p className="signin-note">
          Production will use magic link or Google OAuth. Session persists across refresh
          via cookie.
        </p>
      </div>

      <p className="signin-footer">
        <Link to="/">← Back to home</Link>
      </p>
    </div>
  );
}
