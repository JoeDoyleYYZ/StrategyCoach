import "./load-env.js";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { connectDb, disconnectDb } from "./db/client.js";

async function main() {
  const config = loadConfig();
  await connectDb(config.DATABASE_URL);

  const app = await buildApp(config);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutting down");
    await app.close();
    await disconnectDb();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port: config.API_PORT, host: config.API_HOST });
  app.log.info(`API listening on http://${config.API_HOST}:${config.API_PORT}`);
}

main().catch((error) => {
  console.error("Failed to start API server:", error);
  process.exit(1);
});
