import { createTestDatabase, type TestDatabase } from "@cc/db/testing";
import { HealthResponse } from "@cc/shared";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/bootstrap.js";
import { loadConfig } from "../src/config.js";

function testConfig(overrides: Record<string, string> = {}) {
  return loadConfig({ TURSO_DATABASE_URL: "file:unused.db", LOG_LEVEL: "silent", GIT_SHA: "abc1234", NODE_ENV: "test", ...overrides });
}

describe("GET /v1/health (local SQLite file)", () => {
  let database: TestDatabase;
  let app: INestApplication;

  beforeAll(async () => {
    database = await createTestDatabase();
    app = await createApp({ config: testConfig(), database });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    database.destroy();
  });

  it("reports the database as up and returns the git SHA", async () => {
    const res = await request(app.getHttpServer()).get("/v1/health").expect(200);
    const body = HealthResponse.parse(res.body);
    expect(body).toMatchObject({ status: "ok", db: "ok", sha: "abc1234", env: "test" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("migrations created the Phase 1 tables", async () => {
    const rows = await database.client.execute("select name from sqlite_master where type = 'table' order by name");
    const names = rows.rows.map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(["users", "audit_events", "outbox", "idempotency_keys"]));
  });

  it("audit_events is append-only at the database level", async () => {
    await database.client.execute(
      "insert into audit_events (id, action, target_type, target_id, at) values ('01TESTAUDIT00000000000000A', 'test', 'user', 'u1', 0)",
    );
    await expect(database.client.execute("update audit_events set action = 'x'")).rejects.toThrow(/append-only/);
    await expect(database.client.execute("delete from audit_events")).rejects.toThrow(/append-only/);
  });

  it("mints a request ID, or echoes a safe incoming one", async () => {
    const minted = await request(app.getHttpServer()).get("/v1/health");
    expect(minted.headers["x-request-id"]).toMatch(/^[0-9A-Z]{26}$/);

    const echoed = await request(app.getHttpServer()).get("/v1/health").set("X-Request-Id", "web-req-12345");
    expect(echoed.headers["x-request-id"]).toBe("web-req-12345");

    const unsafe = await request(app.getHttpServer()).get("/v1/health").set("X-Request-Id", "bad id <script>alert(1)</script>");
    expect(unsafe.headers["x-request-id"]).toMatch(/^[0-9A-Z]{26}$/);
  });

  it("returns the standard error envelope for unknown routes", async () => {
    const res = await request(app.getHttpServer()).get("/v1/nope").expect(404);
    expect(res.body).toMatchObject({ error: { code: "NOT_FOUND" }, requestId: res.headers["x-request-id"] });
  });

  it("does not expose the debug route unless enabled", async () => {
    await request(app.getHttpServer()).get("/v1/debug/error").expect(404);
  });
});

describe("GET /v1/health when the database is unreachable", () => {
  it("returns 503 degraded", async () => {
    const database = await createTestDatabase();
    const app = await createApp({ config: testConfig(), database });
    await app.init();
    database.close();
    const res = await request(app.getHttpServer()).get("/v1/health").expect(503);
    expect(res.body).toMatchObject({ status: "degraded", db: "error" });
    await app.close();
    database.destroy();
  });
});

describe("GET /v1/debug/error (debug routes enabled)", () => {
  it("returns a 500 with a request ID and hides the internal message", async () => {
    const database = await createTestDatabase();
    const app = await createApp({ config: testConfig({ ENABLE_DEBUG_ROUTES: "true" }), database });
    await app.init();
    const res = await request(app.getHttpServer()).get("/v1/debug/error").expect(500);
    expect(res.body.error.code).toBe("INTERNAL");
    expect(res.body.error.message).not.toMatch(/Forced/);
    expect(res.body.requestId).toBe(res.headers["x-request-id"]);
    await app.close();
    database.destroy();
  });

  it("is never enabled in production", () => {
    expect(testConfig({ ENABLE_DEBUG_ROUTES: "true", VERCEL_ENV: "production" }).enableDebugRoutes).toBe(false);
  });
});
