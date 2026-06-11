import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

let client: ReturnType<typeof postgres> | null = null;
let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!db) {
    throw new Error("Database not connected. Call connectDb() first.");
  }
  return db;
}

export async function connectDb(databaseUrl: string) {
  if (db) {
    return db;
  }

  client = postgres(databaseUrl, { max: 10 });
  db = drizzle(client, { schema });
  return db;
}

export async function disconnectDb() {
  if (client) {
    await client.end();
    client = null;
    db = null;
  }
}

export async function checkDbHealth(): Promise<boolean> {
  if (!client) {
    return false;
  }
  try {
    await client`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
