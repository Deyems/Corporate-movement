import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Local development reads the repo-root .env; CI and Vercel set real environment variables.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const url = process.env.TURSO_DATABASE_URL;
if (!url) throw new Error("TURSO_DATABASE_URL is not set (see .env.example)");

export default defineConfig({
  dialect: "turso",
  schema: "./src/schema",
  out: "./migrations",
  dbCredentials: {
    url,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  },
  strict: true,
  verbose: true,
});
