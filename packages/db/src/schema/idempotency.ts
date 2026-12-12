import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * PAY 03: stored responses for requests sent with an Idempotency-Key header.
 * A repeated key with the same body hash replays the response; a different hash is a 409.
 */
export const idempotencyKeys = sqliteTable(
  "idempotency_keys",
  {
    key: text("key").notNull(),
    userId: text("user_id").notNull(),
    requestHash: text("request_hash").notNull(),
    statusCode: integer("status_code"),
    responseJson: text("response_json"),
    createdAt: integer("created_at")
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (t) => [primaryKey({ columns: [t.key, t.userId] })],
);

export type IdempotencyKey = typeof idempotencyKeys.$inferSelect;
