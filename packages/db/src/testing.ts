import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDatabase, type DatabaseHandle } from "./client.js";
import { runMigrations } from "./migrate.js";

export interface TestDatabase extends DatabaseHandle {
  url: string;
  /** Close the connection and delete the temporary file. */
  destroy(): void;
}

/** A fresh SQLite file in the OS temp folder with every migration applied. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const dir = mkdtempSync(join(tmpdir(), "cc-test-"));
  const url = `file:${join(dir, "test.db")}`;
  const handle = createDatabase({ url });
  await runMigrations(handle.db);
  return {
    ...handle,
    url,
    destroy() {
      handle.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
