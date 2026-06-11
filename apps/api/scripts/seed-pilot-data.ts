/**
 * Optional dev seed — creates a pilot user and sample assessment.
 *
 * Requires DATABASE_URL. Run after migrations:
 *   pnpm db:migrate && pnpm db:seed
 */
import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  assessmentContext,
  assessments,
  users,
} from "../src/db/schema.js";

const configDir = dirname(fileURLToPath(import.meta.url));
const rootEnv = resolve(configDir, "../../../.env");

if (existsSync(rootEnv)) {
  config({ path: rootEnv });
} else {
  config();
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client);

  const [user] = await db
    .insert(users)
    .values({
      email: "pilot@strategycoach.dev",
      name: "Pilot User",
    })
    .onConflictDoNothing()
    .returning();

  const [existing] = user
    ? [user]
    : await db
        .select()
        .from(users)
        .where(eq(users.email, "pilot@strategycoach.dev"))
        .limit(1);

  const seededUser = existing;

  if (!seededUser) {
    throw new Error("Failed to create or find pilot user");
  }

  const [assessment] = await db
    .insert(assessments)
    .values({
      userId: seededUser.id,
      quarterLabel: "2026-Q2",
      status: "NOT_STARTED",
      currentPhase: "NOT_STARTED",
    })
    .returning();

  await db.insert(assessmentContext).values({
    assessmentId: assessment.id,
    userName: seededUser.name ?? undefined,
    quarterlyPriorities: [],
  });

  console.log("Seeded pilot data:");
  console.log("  userId:", seededUser.id);
  console.log("  assessmentId:", assessment.id);
  console.log("  email:", seededUser.email);

  await client.end();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
