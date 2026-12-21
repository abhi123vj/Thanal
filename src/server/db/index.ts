import "server-only";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { getPool } from "./pool";

type Database = ReturnType<typeof drizzle>;
export type Transaction = Parameters<
  Parameters<Database["transaction"]>[0]
>[0];

/**
 * Runs fn in a transaction that can see only this user's rows. It is the only
 * way to reach record tables. userId must come from the session (SEC-1).
 */
export async function withUser<T>(
  userId: string,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  if (!userId) throw new Error("withUser needs a user ID");
  return drizzle(getPool()).transaction(async (tx) => {
    // The last argument limits the setting to this transaction, so it cannot
    // leak to the next user of a pooled connection.
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return fn(tx);
  });
}
