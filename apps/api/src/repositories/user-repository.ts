import { eq } from "drizzle-orm";
import type { UserName } from "@strategy-coach/shared";
import { getDb } from "../db/client.js";
import { users, type User } from "../db/schema.js";

export class UserRepository {
  async getById(id: string): Promise<User | undefined> {
    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row;
  }

  async getByEmail(email: string): Promise<User | undefined> {
    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row;
  }

  async updateName(id: string, name: UserName): Promise<User | undefined> {
    const db = getDb();
    const [row] = await db
      .update(users)
      .set({ name, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return row;
  }

  async create(email: string, name?: string): Promise<User> {
    const db = getDb();
    const [row] = await db.insert(users).values({ email, name }).returning();
    return row;
  }
}
