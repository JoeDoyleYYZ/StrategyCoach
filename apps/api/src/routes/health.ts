import type { FastifyInstance } from "fastify";
import { checkDbHealth } from "../db/client.js";

export async function registerHealthRoutes(app: FastifyInstance) {
  app.get("/health", async () => {
    const dbHealthy = await checkDbHealth();
    const status = dbHealthy ? "ok" : "degraded";

    return {
      status,
      timestamp: new Date().toISOString(),
      services: {
        api: "ok",
        database: dbHealthy ? "ok" : "unavailable",
      },
    };
  });
}
