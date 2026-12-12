import { integer } from "drizzle-orm/sqlite-core";

/**
 * Columns every mutable table carries (BUILD_PLAN §3).
 * Times are UTC epoch milliseconds; `version` supports optimistic concurrency (TEC 01).
 */
export const mutableColumns = {
  createdAt: integer("created_at")
    .notNull()
    .$defaultFn(() => Date.now()),
  updatedAt: integer("updated_at")
    .notNull()
    .$defaultFn(() => Date.now())
    .$onUpdateFn(() => Date.now()),
  version: integer("version").notNull().default(0),
};
