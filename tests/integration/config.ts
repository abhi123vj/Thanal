// The database made by docker/postgres-init.sh. Override the host for other
// environments; the roles stay the same.
const host =
  process.env.TEST_DATABASE_HOST ??
  `localhost:${process.env.POSTGRES_PORT ?? 55432}`;

// Setup erases this database, so the name is fixed here, not configurable.
export const migratorUrl = `postgresql://thanal_migrator:local-migrator@${host}/thanal_test`;
export const appUrl = `postgresql://thanal_app:local-app@${host}/thanal_test`;
