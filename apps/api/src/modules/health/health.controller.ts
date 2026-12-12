import type { HealthResponse } from "@cc/shared";
import { Controller, Get, HttpStatus, Inject, Res } from "@nestjs/common";
import type { Response } from "express";
import { APP_CONFIG } from "../../app.tokens.js";
import type { AppConfig } from "../../config.js";
import { DatabaseService } from "../database/database.module.js";

@Controller("health")
export class HealthController {
  constructor(
    private readonly database: DatabaseService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** GET /v1/health: DB reachability and the deployed git SHA. 503 when the DB is down. */
  @Get()
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthResponse> {
    const dbOk = await this.database.ping();
    res.status(dbOk ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    res.setHeader("Cache-Control", "no-store");
    return {
      status: dbOk ? "ok" : "degraded",
      db: dbOk ? "ok" : "error",
      sha: this.config.gitSha,
      env: this.config.env,
      time: Date.now(),
    };
  }
}
