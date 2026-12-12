import "reflect-metadata";
import { API_VERSION } from "@cc/shared";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger } from "nestjs-pino";
import { AppModule, type AppModuleOptions } from "./app.module.js";

/** Builds the configured Nest app. Shared by main.ts and the integration tests. */
export async function createApp(options: AppModuleOptions): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(options), {
    rawBody: true, // webhook signatures are checked against the raw body (PAY 04)
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix(API_VERSION);
  app.set("trust proxy", true); // behind Vercel's proxy: real client IP for rate limits
  app.disable("x-powered-by");
  app.enableShutdownHooks();
  return app;
}
