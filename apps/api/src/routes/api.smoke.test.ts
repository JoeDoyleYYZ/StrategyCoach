import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../app.js";
import { loadConfig } from "../config.js";
import { connectDb, disconnectDb } from "../db/client.js";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("API smoke", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    const config = loadConfig();
    await connectDb(config.DATABASE_URL);
    app = await buildApp(config);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await disconnectDb();
  });

  it("GET /health returns api status", async () => {
    const response = await request(app.server).get("/health").expect(200);
    expect(response.body).toMatchObject({
      services: { api: "ok" },
    });
    expect(["ok", "degraded"]).toContain(response.body.status);
  });

  it("GET /assessments requires auth context via dev bypass", async () => {
    const response = await request(app.server).get("/assessments").expect(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("POST /assessments creates assessment for dev user", async () => {
    const label = `smoke-${Date.now()}`;
    const response = await request(app.server)
      .post("/assessments")
      .send({ quarterLabel: label })
      .expect(200);

    expect(response.body).toMatchObject({
      quarterLabel: label,
      status: "NOT_STARTED",
    });
    expect(response.body.id).toBeTruthy();
  });
});
