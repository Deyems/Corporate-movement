import { createClient, type Client } from "@libsql/client";
import { sql } from "drizzle-orm";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema/index.js";

export type Schema = typeof schema;
export type Database = LibSQLDatabase<Schema>;

export interface DatabaseConfig {
  /** `file:../../local.db` locally, `libsql://<db>.turso.io` on Turso. */
  url: string;
  authToken?: string;
}

export interface DatabaseHandle {
  db: Database;
  client: Client;
  /** Runs `select 1`; resolves true when the database answers. */
  ping(): Promise<boolean>;
  close(): void;
}

export function createDatabase(config: DatabaseConfig): DatabaseHandle {
  const client = createClient({ url: config.url, authToken: config.authToken || undefined });
  const db = drizzle(client, { schema });
  if (config.url.startsWith("file:")) {
    // Local SQLite files: wait for the write lock instead of failing at once, and enforce FKs.
    // (Hosted Turso manages both itself.)
    client.executeMultiple("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;").catch(() => undefined);
  }
  return {
    db,
    client,
    async ping() {
      try {
        await db.run(sql`select 1`);
        return true;
      } catch {
        return false;
      }
    },
    close: () => client.close(),
  };
}
