import { readFileSync } from "node:fs";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, type Firestore, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { exportData } from "@/features/account/data/export";
import { deleteRecords } from "@/features/account/data/removal";
import { COLLECTIONS } from "@/features/records/data/records";
import { profile, startEnvironment } from "./environment";

const device = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/lib/firebase/firestore", () => ({ getDb: () => device.db }));

const PROJECT = "demo-thanal-account";
const HOST = `http://localhost:${process.env.FIRESTORE_EMULATOR_PORT ?? 58080}`;
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await startEnvironment(PROJECT);
});
beforeEach(async () => {
  await env.clearFirestore();
  device.db = env.authenticatedContext("ana").firestore();
});
afterAll(() => env?.cleanup());

const when = new Date("2026-12-20T16:30:00Z");

/** Written past the rules, so it needs no knowledge of a collection's fields. */
async function fill(user: string, perCollection: number) {
  await env.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore() as unknown as Firestore;
    await setDoc(doc(db, "users", user), profile());
    await Promise.all(
      COLLECTIONS.flatMap((name) =>
        Array.from({ length: perCollection }, (_, i) =>
          setDoc(doc(db, "users", user, name, `r${i}`), {
            unknownField: { at: Timestamp.fromDate(when) },
          }),
        ),
      ),
    );
  });
}

/** Asks the emulator itself, so a forgotten collection would show up. */
async function left(user: string): Promise<string[]> {
  const response = await fetch(
    `${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/users/${user}:listCollectionIds`,
    { method: "POST", headers: { Authorization: "Bearer owner" }, body: "{}" },
  );
  expect(response.ok).toBe(true);
  const { collectionIds = [] } = (await response.json()) as { collectionIds?: string[] };
  return collectionIds.sort();
}

async function hasProfile(user: string): Promise<boolean> {
  let exists = false;
  await env.withSecurityRulesDisabled(async (admin) => {
    exists = (await getDoc(doc(admin.firestore() as unknown as Firestore, "users", user))).exists();
  });
  return exists;
}

it("covers every collection that the rules allow", () => {
  const rules = readFileSync("firestore.rules", "utf8");
  const named = [...rules.matchAll(/match \/(\w+)\/\{(?!uid\}|database\})\w+\}/g)].map((m) => m[1]);
  expect(named.sort()).toEqual([...COLLECTIONS].sort());
});

it("deletes every record and the profile, and nobody else's", async () => {
  await Promise.all([fill("ana", 2), fill("ben", 1)]);
  expect(await left("ana")).toEqual([...COLLECTIONS].sort());

  await deleteRecords("ana");

  expect(await left("ana")).toEqual([]);
  expect(await hasProfile("ana")).toBe(false);
  expect(await left("ben")).toEqual([...COLLECTIONS].sort());
  expect(await hasProfile("ben")).toBe(true);
});

it("deletes more records than one batch can hold", async () => {
  await fill("ana", 501);
  await deleteRecords("ana");
  expect(await left("ana")).toEqual([]);
}, 30_000);

it("finishes a deletion that was interrupted after the profile", async () => {
  await fill("ana", 1);
  await env.withSecurityRulesDisabled((admin) => admin.firestore().doc("users/ana").delete());
  await deleteRecords("ana");
  expect(await left("ana")).toEqual([]);
});

it("exports every collection, including records this version cannot read", async () => {
  await fill("ana", 2);
  const file = await exportData("ana", "ana@example.com");
  expect(file).toMatchObject({
    complete: true,
    email: "ana@example.com",
    profile: { theme: "system", consentVersion: "2026-12" },
  });
  expect(Object.keys(file.records).sort()).toEqual([...COLLECTIONS].sort());
  for (const name of COLLECTIONS) {
    expect(file.records[name]).toEqual([
      { id: "r0", unknownField: { at: when.toISOString() } },
      { id: "r1", unknownField: { at: when.toISOString() } },
    ]);
  }
});
