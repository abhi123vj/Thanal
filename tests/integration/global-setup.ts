import { Client } from "pg";
import { runMigrations } from "../../src/server/db/migrations";
import { migratorUrl } from "./config";

/** Rebuilds the test database from nothing, using the real migrations. */
export default async function setup() {
  const client = new Client({ connectionString: migratorUrl });
  await client.connect();
  await client.query(`
    drop schema if exists drizzle cascade;
    drop schema if exists public cascade;
    create schema public;
  `);
  await client.end();

  await runMigrations(migratorUrl);
}
