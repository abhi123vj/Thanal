import "server-only";
import { Pool } from "pg";
import { getEnv } from "../env";
import { errorCode, log } from "../log";

// Kept on globalThis so that hot reloading does not open a new pool each time.
const store = globalThis as typeof globalThis & { thanalPool?: Pool };

/**
 * Unscoped access. Record tables must be reached through withUser(); a lint
 * rule limits this import to server/db, server/auth and the readiness check.
 */
export function getPool(): Pool {
  if (!store.thanalPool) {
    const { DATABASE_URL, DATABASE_POOL_SIZE } = getEnv();
    store.thanalPool = new Pool({
      connectionString: DATABASE_URL,
      max: DATABASE_POOL_SIZE,
      connectionTimeoutMillis: 3_000,
      statement_timeout: 10_000,
      query_timeout: 15_000,
    });
    // Without a listener, a dropped idle connection would end the process.
    store.thanalPool.on("error", (error) =>
      log("error", "db_idle_connection_failed", { code: errorCode(error) }),
    );
  }
  return store.thanalPool;
}
