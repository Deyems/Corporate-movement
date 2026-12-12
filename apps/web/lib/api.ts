import { ApiErrorBody } from "@cc/shared";
import type { z } from "zod";
import { resolveApiOrigin } from "./api-origin";

/** Thrown for any non-2xx API response. `requestId` is what support asks for. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiPath = `/v1/${string}`;

/**
 * Typed fetch wrapper for the NestJS API.
 * In the browser it calls same-origin /api/* (rewritten to the API); on the server it calls
 * API_ORIGIN directly. Responses are validated with the shared Zod schema.
 */
export async function api<S extends z.ZodType>(
  path: ApiPath,
  schema: S,
  init: RequestInit & { okStatuses?: number[] } = {},
): Promise<z.infer<S>> {
  const { okStatuses = [], ...requestInit } = init;
  const base = typeof window === "undefined" ? resolveApiOrigin() : "/api";
  const res = await fetch(`${base}${path}`, {
    ...requestInit,
    headers: { Accept: "application/json", ...requestInit.headers },
    credentials: "same-origin",
  });
  const json: unknown = await res.json().catch(() => null);

  if (!res.ok && !okStatuses.includes(res.status)) {
    const parsed = ApiErrorBody.safeParse(json);
    const requestId = res.headers.get("x-request-id") ?? undefined;
    if (parsed.success) {
      throw new ApiError(res.status, parsed.data.error.code, parsed.data.error.message, parsed.data.requestId ?? requestId);
    }
    throw new ApiError(res.status, `HTTP_${res.status}`, res.statusText || "Request failed", requestId);
  }
  return schema.parse(json);
}
