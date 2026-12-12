import type { IncomingMessage, ServerResponse } from "node:http";
import { newId, REQUEST_ID_HEADER } from "@cc/shared";

const SAFE_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/**
 * Use the caller's X-Request-Id when it looks safe (so the web app can pass its own through),
 * otherwise mint a ULID. The ID is echoed in the response header and in every log line.
 */
export function genRequestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
  const id = candidate && SAFE_ID.test(candidate) ? candidate : newId();
  res.setHeader("X-Request-Id", id);
  return id;
}

/** The request ID pino-http attached to the request, if any. */
export function requestIdOf(req: unknown): string | undefined {
  const id = (req as { id?: unknown } | undefined)?.id;
  return typeof id === "string" ? id : undefined;
}
