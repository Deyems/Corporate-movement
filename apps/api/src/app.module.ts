import type { DatabaseHandle } from "@cc/db";
import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { LoggerModule } from "nestjs-pino";
import { AllExceptionsFilter } from "./common/all-exceptions.filter.js";
import { genRequestId } from "./common/request-id.js";
import { APP_CONFIG } from "./app.tokens.js";
import type { AppConfig } from "./config.js";
import { DatabaseModule } from "./modules/database/database.module.js";
import { DebugController } from "./modules/debug/debug.controller.js";
import { HealthController } from "./modules/health/health.controller.js";

export interface AppModuleOptions {
  config: AppConfig;
  /** Tests pass a ready database; the app opens one from config. */
  database?: DatabaseHandle;
}

@Module({})
export class AppModule {
  static forRoot({ config, database }: AppModuleOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        LoggerModule.forRoot({
          pinoHttp: {
            level: config.logLevel,
            genReqId: genRequestId,
            // Structured JSON logs. Never log secrets, tokens or personal data (TEC 03, ADM 02).
            redact: {
              paths: [
                "req.headers.cookie",
                "req.headers.authorization",
                "req.headers['x-paystack-signature']",
                "req.headers['paystack-signature']",
                "req.headers['idempotency-key']",
                'res.headers["set-cookie"]',
                "req.headers['x-forwarded-for']",
                "req.headers['x-real-ip']",
                "req.remoteAddress",
              ],
              remove: true,
            },
            customProps: () => ({ sha: config.gitSha, env: config.env }),
            autoLogging: { ignore: (req) => req.url === "/v1/health" },
          },
        }),
        DatabaseModule.forRoot(database ?? config.database),
      ],
      controllers: [HealthController, ...(config.enableDebugRoutes ? [DebugController] : [])],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
