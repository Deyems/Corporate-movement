import type { OutboxKind } from "@cc/shared";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * TEC 02: notifications and provider commands written in the same transaction as the
 * change that caused them, then sent by POST /v1/jobs/outbox.
 */
export const outbox = sqliteTable(
  "outbox",
  {
    id: text("id").primaryKey(),
    kind: text("kind").$type<OutboxKind>().notNull(),
    payloadJson: text("payload_json").notNull(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: integer("next_attempt_at").notNull(),
    sentAt: integer("sent_at"),
    lastError: text("last_error"),
    createdAt: integer("created_at")
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (t) => [index("outbox_due_idx").on(t.sentAt, t.nextAttemptAt)],
);

export type OutboxRow = typeof outbox.$inferSelect;
export type NewOutboxRow = typeof outbox.$inferInsert;
