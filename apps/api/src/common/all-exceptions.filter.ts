import type { ApiErrorBody } from "@cc/shared";
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import * as Sentry from "@sentry/nestjs";
import type { Request, Response } from "express";
import { PinoLogger } from "nestjs-pino";
import { requestIdOf } from "./request-id.js";

const STATUS_CODES: Record<number, string> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "UNPROCESSABLE",
  429: "TOO_MANY_REQUESTS",
};

/**
 * One error shape for every response: { error: { code, message }, requestId }.
 * Unexpected errors are logged, sent to Sentry tagged with the request ID, and hidden from the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const requestId = requestIdOf(req);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = "INTERNAL";
    let message = "Something went wrong. Quote the request ID if you contact support.";

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      const detail = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
      code = typeof detail.code === "string" ? detail.code : (STATUS_CODES[status] ?? `HTTP_${status}`);
      const raw = typeof body === "string" ? body : detail.message;
      message = Array.isArray(raw) ? raw.join("; ") : typeof raw === "string" ? raw : exception.message;
    }

    if (status >= 500) {
      this.logger.error({ err: exception, requestId }, "Unhandled error");
      Sentry.withScope((scope) => {
        if (requestId) scope.setTag("request_id", requestId);
        scope.setTag("route", `${req.method} ${req.route?.path ?? req.path}`);
        Sentry.captureException(exception);
      });
    }

    const payload: ApiErrorBody = { error: { code, message }, requestId };
    res.status(status).json(payload);
  }
}
