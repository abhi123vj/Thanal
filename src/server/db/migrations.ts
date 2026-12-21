import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

// Any fixed number works; it makes simultaneous migration jobs take turns.
const LOCK_ID = 7_426_001;

export async function runMigrations(connectionString: string) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  } finally {
    // Closing the session also releases the lock.
    await client.end();
  }
}
