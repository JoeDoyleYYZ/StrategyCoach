import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import { ZodError } from "zod";
import { getCorsOrigins, type Env } from "./config.js";
import { registerAuth } from "./middleware/auth.js";
import { registerRateLimit } from "./middleware/rate-limit.js";
import { createRepositories } from "./repositories/index.js";
import { registerAssessmentRoutes } from "./routes/assessments.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerChatRoutes } from "./routes/chat.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerMatrixRoutes } from "./routes/matrix.js";
import { registerOutcomeRoutes } from "./routes/outcomes.js";
import { registerRecommendationRoutes } from "./routes/recommendations.js";
import { registerTaskRoutes } from "./routes/tasks.js";
import { registerUserRoutes } from "./routes/users.js";

export async function buildApp(config: Env) {
  const app = Fastify({
    logger: {
      level: config.NODE_ENV === "production" ? "info" : "debug",
    },
  });

  await app.register(cors, {
    origin: getCorsOrigins(config.CORS_ORIGINS),
    credentials: true,
  });

  await app.register(websocket);

  await registerRateLimit(app, config);

  app.decorate("repositories", createRepositories());

  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    if (error instanceof ZodError) {
      reply.status(400).send({
        error: "Validation error",
        statusCode: 400,
        details: error.issues,
      });
      return;
    }
    app.log.error(error);
    const statusCode = error.statusCode ?? 500;
    reply.status(statusCode).send({
      error: statusCode >= 500 ? "Internal Server Error" : error.message,
      statusCode,
    });
  });

  await registerHealthRoutes(app);
  await registerAuth(app, config);
  await registerAuthRoutes(app, config);
  await registerUserRoutes(app);
  await registerAssessmentRoutes(app);
  await registerTaskRoutes(app, config);
  await registerMatrixRoutes(app);
  await registerRecommendationRoutes(app);
  await registerOutcomeRoutes(app);
  await registerChatRoutes(app, config);

  return app;
}

declare module "fastify" {
  interface FastifyInstance {
    repositories: ReturnType<typeof createRepositories>;
  }
}
