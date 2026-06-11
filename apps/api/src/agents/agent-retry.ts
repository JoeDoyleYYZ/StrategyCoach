/**
 * Agent retry policy (Wave 4 / PLAN §4.1)
 *
 * Two failure modes from @cursor/sdk (see SDK skill § "Two kinds of failure"):
 *
 * 1. **CursorAgentError (thrown)** — run never started (auth, config, network).
 *    Retry when `error.isRetryable` is true, honoring `RateLimitError.retryAfter`.
 *
 * 2. **run.status !== "finished"** — run started but failed mid-flight.
 *    Do NOT auto-retry; surface a user-friendly message and log run_id for ops.
 *
 * Missing CURSOR_API_KEY is treated as configuration — no SDK calls, friendly UI message.
 */
import { CursorAgentError, RateLimitError } from "@cursor/sdk";

export const AGENT_NOT_CONFIGURED_MESSAGE =
  "Coaching AI is not configured on this server. You can still enter tasks manually; contact your facilitator to enable coaching.";

export const AGENT_UNAVAILABLE_MESSAGE =
  "Coaching is temporarily unavailable. Your progress is saved — please try again in a few minutes.";

export function isAgentConfigured(apiKey?: string): boolean {
  return Boolean(apiKey?.trim());
}

export class AgentRunFailedError extends Error {
  readonly name = "AgentRunFailedError";

  constructor(
    public readonly runId: string,
    public readonly status: string,
  ) {
    super(`Agent run ${runId} ended with status: ${status}`);
  }
}

export function assertRunFinished(run: { id: string; status: string }): void {
  if (run.status !== "finished") {
    throw new AgentRunFailedError(run.id, run.status);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface AgentRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

/**
 * Retries only thrown CursorAgentError when isRetryable.
 * Run-status failures must be handled separately via assertRunFinished.
 */
export async function withAgentRetry<T>(
  fn: () => Promise<T>,
  options: AgentRetryOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 500;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!(err instanceof CursorAgentError) || !err.isRetryable) {
        throw err;
      }
      if (attempt === maxRetries) {
        break;
      }
      const delay = baseDelayMs * 2 ** attempt;
      if (err instanceof RateLimitError) {
        // Honor backend retry guidance when exposed on the error instance.
        const retryAfter = (err as RateLimitError & { retryAfter?: number | string })
          .retryAfter;
        if (retryAfter != null) {
          const parsed = Number(retryAfter);
          if (Number.isFinite(parsed) && parsed > 0) {
            await sleep(parsed * 1000);
            continue;
          }
        }
      }
      await sleep(delay);
    }
  }

  throw lastError;
}

export function toUserFacingAgentError(
  error: unknown,
  apiKeyConfigured: boolean,
): string {
  if (!apiKeyConfigured) {
    return AGENT_NOT_CONFIGURED_MESSAGE;
  }
  if (
    error instanceof CursorAgentError ||
    error instanceof AgentRunFailedError
  ) {
    return AGENT_UNAVAILABLE_MESSAGE;
  }
  if (error instanceof Error && error.message.includes("CURSOR_API_KEY")) {
    return AGENT_NOT_CONFIGURED_MESSAGE;
  }
  return AGENT_UNAVAILABLE_MESSAGE;
}
