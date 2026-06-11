import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().default(3001),
  API_HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z.string().min(1).default("dev-secret-change-me"),
  CURSOR_API_KEY: z.string().optional(),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  /** Pilot dev auth: when true, skip magic-link/OAuth and resolve user via headers (see auth.ts). */
  DEV_AUTH_BYPASS: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  /** Email of the auto-authenticated pilot user when DEV_AUTH_BYPASS is enabled. */
  DEV_AUTH_USER_EMAIL: z.string().email().default("pilot@strategycoach.dev"),
  /** REST rate limit: max requests per window (excludes /health). */
  RATE_LIMIT_MAX: z.coerce.number().default(120),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60_000),
  /** WebSocket chat: max user messages per connection per minute. */
  WS_MESSAGE_RATE_LIMIT: z.coerce.number().default(30),
});

export type Env = z.infer<typeof envSchema>;

export function loadConfig(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${message}`);
  }
  return parsed.data;
}

export function getCorsOrigins(corsOrigins: string): string[] {
  return corsOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
