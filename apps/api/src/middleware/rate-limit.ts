import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";
import type { Env } from "../config.js";

export async function registerRateLimit(
  app: FastifyInstance,
  config: Env,
): Promise<void> {
  await app.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_MAX,
    timeWindow: config.RATE_LIMIT_WINDOW_MS,
    allowList: (request) => request.url.split("?")[0] === "/health",
    errorResponseBuilder: (_request, context) => ({
      error: "Too many requests. Please slow down and try again.",
      statusCode: 429,
      retryAfter: context.after,
    }),
  });
}

/** Per-WebSocket message rate limit (in-memory, per connection). */
export function createWsMessageLimiter(maxPerMinute: number) {
  const timestamps: number[] = [];

  return {
    tryConsume(): boolean {
      const now = Date.now();
      const windowStart = now - 60_000;
      while (timestamps.length > 0 && timestamps[0]! < windowStart) {
        timestamps.shift();
      }
      if (timestamps.length >= maxPerMinute) {
        return false;
      }
      timestamps.push(now);
      return true;
    },
  };
}
