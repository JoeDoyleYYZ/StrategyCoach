import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Env } from "../config.js";
import { sessionCookieHeader } from "../middleware/session.js";

const DevSignInSchema = z.object({
  email: z.string().email(),
});

export async function registerAuthRoutes(app: FastifyInstance, config: Env) {
  app.post("/auth/dev", async (request, reply) => {
    if (!config.DEV_AUTH_BYPASS) {
      throw Object.assign(new Error("Dev auth is disabled"), { statusCode: 403 });
    }

    const body = DevSignInSchema.parse(request.body);
    let user = await app.repositories.users.getByEmail(body.email);
    if (!user) {
      user = await app.repositories.users.create(body.email);
    }

    reply.header("Set-Cookie", sessionCookieHeader(user.id, config.SESSION_SECRET));

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  });
}
