import { Controller, Get } from "@nestjs/common";

/**
 * Registered only when ENABLE_DEBUG_ROUTES=true and never in production.
 * Used to prove Phase 1's "a forced error appears in Sentry with a request ID".
 */
@Controller("debug")
export class DebugController {
  @Get("error")
  forceError(): never {
    throw new Error("Forced test error from GET /v1/debug/error");
  }
}
