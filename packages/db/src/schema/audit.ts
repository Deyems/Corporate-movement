import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * ADM 02: append-only record of who did what, when, with before/after values.
 * A database trigger (migration 0001) rejects UPDATE and DELETE on this table.
 */
export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id"),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    reason: text("reason"),
    beforeJson: text("before_json"),
    afterJson: text("after_json"),
    approverId: text("approver_id"),
    correlationId: text("correlation_id"),
    at: integer("at").notNull(),
  },
  (t) => [
    index("audit_events_target_idx").on(t.targetType, t.targetId),
    index("audit_events_actor_idx").on(t.actorId),
    index("audit_events_at_idx").on(t.at),
  ],
);

export type AuditEvent = typeof auditEvents.$inferSelect;
export type NewAuditEvent = typeof auditEvents.$inferInsert;
