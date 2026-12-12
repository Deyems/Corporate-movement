import { existsSync } from "node:fs";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { resolveApiOrigin } from "./lib/api-origin";

// Local development reads the repo-root .env; Vercel sets real environment variables.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const apiOrigin = resolveApiOrigin();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The browser only ever talks to this origin; /api/* is proxied to the NestJS deployment,
  // so session cookies stay first-party (spec Section 12).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/:path*` }];
  },
};

export default process.env.NEXT_PUBLIC_SENTRY_DSN
  ? withSentryConfig(nextConfig, {
      silent: true,
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
    })
  : nextConfig;
