export * from "./client.js";
export * from "./migrate.js";
export * from "./schema/index.js";

// Re-export query helpers so every package uses the same drizzle-orm instance.
export { and, asc, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
