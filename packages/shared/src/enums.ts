import { z } from "zod";

/** Account roles (spec Section 2 and ADM 01). */
export const USER_ROLES = [
  "passenger",
  "driver",
  "admin_ops",
  "admin_verify",
  "admin_finance",
  "auditor",
  "owner",
] as const;
export const UserRole = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRole>;

export const ADMIN_ROLES = ["admin_ops", "admin_verify", "admin_finance", "auditor", "owner"] as const satisfies readonly UserRole[];

/** Verification states (spec Section 4). */
export const USER_STATUSES = ["pending", "needs_info", "approved", "rejected", "suspended", "expired"] as const;
export const UserStatus = z.enum(USER_STATUSES);
export type UserStatus = z.infer<typeof UserStatus>;

/** Notification kinds sent through the outbox (TEC 02). Extended as features arrive. */
export const OUTBOX_KINDS = ["sms", "email", "push"] as const;
export const OutboxKind = z.enum(OUTBOX_KINDS);
export type OutboxKind = z.infer<typeof OutboxKind>;
