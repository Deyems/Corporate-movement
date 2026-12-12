import { newId } from "@cc/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { idempotencyKeys, outbox, users } from "./schema/index.js";
import { createTestDatabase, type TestDatabase } from "./testing.js";

describe("schema (fresh SQLite file, all migrations)", () => {
  let t: TestDatabase;

  beforeAll(async () => {
    t = await createTestDatabase();
  });
  afterAll(() => t.destroy());

  it("fills created_at / updated_at / version defaults", async () => {
    const before = Date.now();
    const [user] = await t.db.insert(users).values({ id: newId(), phone: "+2348000000001" }).returning();
    expect(user).toMatchObject({ status: "pending", version: 0 });
    expect(user!.createdAt).toBeGreaterThanOrEqual(before);
    expect(user!.updatedAt).toBeGreaterThanOrEqual(user!.createdAt);
  });

  it("rejects a second user with the same phone", async () => {
    await expect(t.db.insert(users).values({ id: newId(), phone: "+2348000000001" })).rejects.toThrow();
  });

  it("updates updated_at on change", async () => {
    const [user] = await t.db.insert(users).values({ id: newId(), phone: "+2348000000002" }).returning();
    await new Promise((r) => setTimeout(r, 5));
    const [changed] = await t.db.update(users).set({ legalName: "Ada" }).where(eq(users.id, user!.id)).returning();
    expect(changed!.updatedAt).toBeGreaterThan(user!.updatedAt);
  });

  it("deduplicates outbox rows by dedupe_key", async () => {
    const row = { kind: "sms" as const, payloadJson: "{}", dedupeKey: "booking:1:confirmed", nextAttemptAt: 0 };
    await t.db.insert(outbox).values({ id: newId(), ...row });
    await expect(t.db.insert(outbox).values({ id: newId(), ...row })).rejects.toThrow();
  });

  it("allows the same idempotency key for different users but not the same user", async () => {
    await t.db.insert(idempotencyKeys).values({ key: "k1", userId: "u1", requestHash: "h" });
    await t.db.insert(idempotencyKeys).values({ key: "k1", userId: "u2", requestHash: "h" });
    await expect(t.db.insert(idempotencyKeys).values({ key: "k1", userId: "u1", requestHash: "h" })).rejects.toThrow();
  });
});
