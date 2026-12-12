// Sentry must initialise before the rest of the app is imported (see main.ts import order).
import * as Sentry from "@sentry/nestjs";

const dsn = process.env.SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_SHA,
    tracesSampleRate: 0.1,
    // Collect no personal data: request bodies carry phone numbers and OTP codes (TEC 03, ADM 02).
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { allow: ["user-agent", "content-type", "x-request-id"] }, response: false },
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
    },
  });
}
