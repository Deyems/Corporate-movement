import { z } from "zod";

/** Response of GET /v1/health. */
export const HealthResponse = z.object({
  status: z.enum(["ok", "degraded"]),
  db: z.enum(["ok", "error"]),
  sha: z.string(),
  env: z.string(),
  time: z.number().int(),
});
export type HealthResponse = z.infer<typeof HealthResponse>;

/** Body of every error response from the API. */
export const ApiErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
  requestId: z.string().optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
