import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/libsql/migrator";
import type { Database } from "./client.js";

/** Absolute path to the SQL migrations shipped with this package. */
export const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

/** Apply every pending migration. Used by tests; CI and deploys use `drizzle-kit migrate`. */
export async function runMigrations(db: Database): Promise<void> {
  await migrate(db, { migrationsFolder });
}
