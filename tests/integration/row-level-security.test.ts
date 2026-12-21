import { sql } from "drizzle-orm";
import { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { withUser } from "@/server/db";
import { runMigrations } from "@/server/db/migrations";
import { getPool } from "@/server/db/pool";
import { migratorUrl } from "./config";

// Exists only here. Real tables follow the same pattern: docs/DATA_MODEL.md.
const owner = new Client({ connectionString: migratorUrl });

beforeAll(async () => {
  await owner.connect();
  await owner.query(`
    create table rls_probe (user_id text not null, note text not null);
    alter table rls_probe enable row level security;
    alter table rls_probe force row level security;
    create policy owner_only on rls_probe
      using (user_id = nullif(current_setting('app.user_id', true), ''))
      with check (user_id = nullif(current_setting('app.user_id', true), ''));
    grant select, insert, update, delete on rls_probe to thanal_app;
  `);
});

afterAll(async () => {
  await owner.query("drop table if exists rls_probe");
  await owner.end();
  await getPool().end();
});

const add = (userId: string, rowOwner = userId) =>
  withUser(userId, (tx) =>
    tx.execute(sql`insert into rls_probe values (${rowOwner}, 'note')`),
  );
const countAs = (userId: string) =>
  withUser(userId, async (tx) => {
    const { rows } = await tx.execute(sql`select user_id from rls_probe`);
    return rows.map((row) => row.user_id);
  });

describe("row-level security through withUser", () => {
  beforeEach(async () => {
    for (const user of ["ana", "ben"]) {
      await withUser(user, (tx) => tx.execute(sql`delete from rls_probe`));
      await add(user);
    }
  });

  it("returns only the user's own rows, without any filter in the query", async () => {
    expect(await countAs("ana")).toEqual(["ana"]);
    expect(await countAs("ben")).toEqual(["ben"]);
  });

  it("returns nothing without a user context, even on a reused connection", async () => {
    await countAs("ana");
    const { rows } = await getPool().query("select * from rls_probe");
    expect(rows).toEqual([]);
  });

  it("returns nothing without a user context on a new connection", async () => {
    const fresh = new Client({ connectionString: process.env.DATABASE_URL });
    await fresh.connect();
    const { rows } = await fresh.query("select * from rls_probe");
    await fresh.end();
    expect(rows).toEqual([]);
  });

  it("cannot change or delete another user's rows", async () => {
    await withUser("ana", async (tx) => {
      const update = await tx.execute(
        sql`update rls_probe set note = 'x' where user_id = 'ben'`,
      );
      const remove = await tx.execute(
        sql`delete from rls_probe where user_id = 'ben'`,
      );
      expect([update.rowCount, remove.rowCount]).toEqual([0, 0]);
    });
    expect(await countAs("ben")).toEqual(["ben"]);
  });

  it("cannot create a row for another user, or give one away", async () => {
    const refused = { cause: { code: "42501" } };
    await expect(add("ana", "ben")).rejects.toMatchObject(refused);
    await expect(
      withUser("ana", (tx) =>
        tx.execute(sql`update rls_probe set user_id = 'ben'`),
      ),
    ).rejects.toMatchObject(refused);
  });

  it("applies to the table owner too", async () => {
    const { rows } = await owner.query("select * from rls_probe");
    expect(rows).toEqual([]);
  });

  it("rolls back when the callback fails", async () => {
    await expect(
      withUser("ana", async (tx) => {
        await tx.execute(sql`delete from rls_probe`);
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    expect(await countAs("ana")).toEqual(["ana"]);
  });

  it("refuses an empty user ID", async () => {
    await expect(countAs("")).rejects.toThrow("user ID");
  });
});

describe("database roles", () => {
  it("gives the app role no way around row-level security", async () => {
    const { rows } = await getPool().query(`
      select rolsuper, rolbypassrls, rolcreaterole, rolcreatedb,
        pg_has_role('thanal_app', 'thanal_migrator', 'member') as is_migrator,
        has_schema_privilege('public', 'create') as can_create
      from pg_roles where rolname = current_user`);
    expect(rows).toEqual([
      {
        rolsuper: false,
        rolbypassrls: false,
        rolcreaterole: false,
        rolcreatedb: false,
        is_migrator: false,
        can_create: false,
      },
    ]);
  });

  it("applies migrations repeatedly and at the same time without error", async () => {
    await Promise.all([runMigrations(migratorUrl), runMigrations(migratorUrl)]);
  });
});
