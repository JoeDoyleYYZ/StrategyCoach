import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@strategy-coach/shared": path.resolve(
        __dirname,
        "../../packages/shared/src/index.ts",
      ),
      "@strategy-coach/agent-prompts": path.resolve(
        __dirname,
        "../../packages/agent-prompts/src/index.ts",
      ),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
