import { DEFAULT_HOLD_MINUTES, DEFAULT_WAIT_MINUTES } from "@cc/shared";
import { z } from "zod";

const LogLevel = z.enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"]);

const EnvSchema = z.object({
  NODE_ENV: z.string().default("development"),
  VERCEL_ENV: z.string().optional(),
  PORT: z.coerce.number().int().positive().default(4000),
  TURSO_DATABASE_URL: z.string().min(1, "TURSO_DATABASE_URL is required"),
  TURSO_AUTH_TOKEN: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  LOG_LEVEL: LogLevel.default("info"),
  ENABLE_DEBUG_ROUTES: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  VERCEL_GIT_COMMIT_SHA: z.string().optional(),
  GIT_SHA: z.string().optional(),
  HOLD_MINUTES: z.coerce.number().int().positive().default(DEFAULT_HOLD_MINUTES),
  WAIT_MINUTES: z.coerce.number().int().positive().default(DEFAULT_WAIT_MINUTES),
});

export interface AppConfig {
  /** "production" | "preview" | "development" | "test" */
  env: string;
  port: number;
  database: { url: string; authToken?: string };
  sentryDsn?: string;
  logLevel: z.infer<typeof LogLevel>;
  enableDebugRoutes: boolean;
  gitSha: string;
  holdMinutes: number;
  waitMinutes: number;
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid API environment: ${problems}`);
  }
  const e = parsed.data;
  return {
    env: e.VERCEL_ENV ?? e.NODE_ENV,
    port: e.PORT,
    database: { url: e.TURSO_DATABASE_URL, authToken: e.TURSO_AUTH_TOKEN || undefined },
    sentryDsn: e.SENTRY_DSN || undefined,
    logLevel: e.LOG_LEVEL,
    // Never in production, whatever the variable says.
    enableDebugRoutes: e.ENABLE_DEBUG_ROUTES && e.VERCEL_ENV !== "production",
    gitSha: e.VERCEL_GIT_COMMIT_SHA ?? e.GIT_SHA ?? "dev",
    holdMinutes: e.HOLD_MINUTES,
    waitMinutes: e.WAIT_MINUTES,
  };
}
