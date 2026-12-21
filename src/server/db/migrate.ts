// The migration command. It is bundled to dist/migrate.mjs and run as a
// one-off job, never on app start.
import "server-only";
import { errorCode, log } from "../log";
import { runMigrations } from "./migrations";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  log("error", "migration_config_missing", { name: "MIGRATION_DATABASE_URL" });
  process.exit(1);
}

try {
  await runMigrations(url);
  log("info", "migrations_applied");
} catch (error) {
  log("error", "migrations_failed", { code: errorCode(error) });
  // Migrations are our own SQL, but data can appear in PostgreSQL's "detail".
  if (error instanceof Error) {
    const cause = error.cause instanceof Error ? error.cause : error;
    process.stderr.write(`${cause.message}\n`);
  }
  process.exit(1);
}
