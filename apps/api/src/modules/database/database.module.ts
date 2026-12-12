import { createDatabase, type DatabaseHandle } from "@cc/db";
import { type DynamicModule, Global, Inject, Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";

export const DATABASE_HANDLE = Symbol("DATABASE_HANDLE");

/**
 * The single entry point to the database for the API. Feature repositories inject this;
 * controllers never touch it directly (BUILD_PLAN §1 conventions).
 */
@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_HANDLE) private readonly handle: DatabaseHandle) {}

  get db() {
    return this.handle.db;
  }

  ping(): Promise<boolean> {
    return this.handle.ping();
  }

  onApplicationShutdown(): void {
    this.handle.close();
  }
}

@Global()
@Module({})
export class DatabaseModule {
  /** Pass an existing handle (tests) or a URL/token pair (app). */
  static forRoot(source: DatabaseHandle | { url: string; authToken?: string }): DynamicModule {
    const handle = "db" in source ? source : createDatabase(source);
    return {
      module: DatabaseModule,
      providers: [{ provide: DATABASE_HANDLE, useValue: handle }, DatabaseService],
      exports: [DatabaseService],
    };
  }
}
