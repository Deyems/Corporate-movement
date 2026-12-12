import type { UserStatus } from "@cc/shared";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { mutableColumns } from "./columns.js";

/** VER 01: verified phone, legal name, photo, status and accepted policy versions. */
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  phone: text("phone").notNull().unique(),
  legalName: text("legal_name"),
  photoBlobKey: text("photo_blob_key"),
  status: text("status").$type<UserStatus>().notNull().default("pending"),
  termsVersion: text("terms_version"),
  privacyVersion: text("privacy_version"),
  acceptedAt: integer("accepted_at"),
  ...mutableColumns,
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
