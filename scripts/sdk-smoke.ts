/**
 * Cursor SDK smoke test — verifies Agent.prompt wiring.
 *
 * Requires CURSOR_API_KEY in environment (.env or shell).
 * Skips the actual API call when no key is set.
 *
 * Run: pnpm sdk:smoke
 */
import "./load-env.js";
import { Agent } from "@cursor/sdk";

async function main() {
  const apiKey = process.env.CURSOR_API_KEY;

  if (!apiKey) {
    console.log("SKIP: CURSOR_API_KEY not set — SDK smoke test skipped.");
    console.log("Set CURSOR_API_KEY in .env to run the live smoke test.");
    process.exit(0);
  }

  console.log("Running Cursor SDK smoke test…");

  const result = await Agent.prompt(
    'Reply with exactly this JSON and nothing else: {"ok":true,"message":"sdk-smoke"}',
    {
      apiKey,
      model: { id: "composer-2.5" },
      local: { cwd: process.cwd(), settingSources: [] },
    },
  );

  console.log("Status:", result.status);
  console.log("Result:", result.result);

  if ("agentId" in result && result.agentId) {
    console.log("agentId:", result.agentId);
  }
  if ("id" in result) {
    console.log("run.id:", result.id);
  }

  if (result.status !== "finished") {
    console.error("SDK smoke test failed — unexpected status:", result.status);
    process.exit(1);
  }

  console.log("SDK smoke test passed.");
}

main().catch((error) => {
  console.error("SDK smoke test error:", error);
  process.exit(1);
});
