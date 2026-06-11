import { UserNameSchema } from "@strategy-coach/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

const PatchUserSchema = z.object({
  name: UserNameSchema,
});

export async function registerUserRoutes(app: FastifyInstance) {
  app.get("/users/me", async (request) => {
    const user = await app.repositories.users.getById(request.userId);
    if (!user) {
      throw Object.assign(new Error("User not found"), { statusCode: 404 });
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  });

  app.patch("/users/me", async (request) => {
    const body = PatchUserSchema.parse(request.body);
    const user = await app.repositories.users.updateName(request.userId, body.name);
    if (!user) {
      throw Object.assign(new Error("User not found"), { statusCode: 404 });
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  });
}
