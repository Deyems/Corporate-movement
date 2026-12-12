// Imported first by main.ts. Locally, load the repo-root .env; on Vercel the file does not
// exist and real environment variables are already set. Existing variables are not overridden.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const rootEnv = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
