import { config } from "dotenv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rootEnv = resolve(rootDir, ".env");

if (existsSync(rootEnv)) {
  config({ path: rootEnv });
} else {
  config();
}
