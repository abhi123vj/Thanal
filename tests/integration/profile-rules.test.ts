import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

let env: RulesTestEnvironment;

beforeAll(async () => {
  setLogLevel("silent"); // Refusals are expected here.
  env = await initializeTestEnvironment({
    projectId: "demo-thanal-rules",
    firestore: {
      host: "localhost",
      port: Number(process.env.FIRESTORE_EMULATOR_PORT ?? 58080),
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });
});
beforeEach(() => env.clearFirestore());
afterAll(() => env?.cleanup());

const as = (user: string) => env.authenticatedContext(user).firestore();
const profile = () => ({
  consentVersion: "2026-12",
  consentedAt: serverTimestamp(),
  theme: "system",
  hiddenOptionIds: [] as string[],
});
const own = (user: string) => doc(as(user), "users", user);

describe("profiles", () => {
  it("lets the owner create, read, change and delete", async () => {
    await assertSucceeds(setDoc(own("ana"), profile()));
    expect((await assertSucceeds(getDoc(own("ana")))).exists()).toBe(true);
    await assertSucceeds(updateDoc(own("ana"), { theme: "dark" }));
    await assertSucceeds(deleteDoc(own("ana")));
  });

  it("refuses everyone else, even with the user's ID", async () => {
    await setDoc(own("ana"), profile());
    const others = [as("ben"), env.unauthenticatedContext().firestore()];
    for (const db of others) {
      const target = doc(db, "users", "ana");
      await assertFails(getDoc(target));
      await assertFails(setDoc(target, profile()));
      await assertFails(updateDoc(target, { theme: "dark" }));
      await assertFails(deleteDoc(target));
    }
  });

  it.each([
    ["an unknown field", { extra: 1 }],
    ["a wrong type", { hiddenOptionIds: "nausea" }],
    ["an unknown theme", { theme: "neon" }],
    ["an oversized value", { consentVersion: "x".repeat(21) }],
    ["too many hidden options", { hiddenOptionIds: Array(101).fill("x") }],
    ["a consent time chosen by the browser", { consentedAt: Timestamp.fromMillis(0) }],
  ])("refuses %s", async (_, change) => {
    await assertFails(setDoc(own("ana"), { ...profile(), ...change }));
  });

  it("refuses a missing field", async () => {
    await assertFails(setDoc(own("ana"), { theme: "dark" }));
  });

  it("dates every consent change by the server", async () => {
    await setDoc(own("ana"), profile());
    await assertFails(updateDoc(own("ana"), { consentVersion: "2027-01" }));
    await assertSucceeds(
      updateDoc(own("ana"), {
        consentVersion: "2027-01",
        consentedAt: serverTimestamp(),
      }),
    );
  });
});

it("refuses every path the rules do not name", async () => {
  for (const path of ["users/ana/episodes/1", "other/1"]) {
    await assertFails(getDoc(doc(as("ana"), path)));
    await assertFails(setDoc(doc(as("ana"), path), { a: 1 }));
  }
});
