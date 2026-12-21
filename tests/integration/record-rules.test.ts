import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  type DocumentData,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/features/records/data/records";
import { profile, startEnvironment } from "./environment";

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await startEnvironment("demo-thanal-records");
});
beforeEach(() => env.clearFirestore());
afterAll(() => env?.cleanup());

const as = (user: string) => env.authenticatedContext(user).firestore();
const consent = (user: string) => setDoc(doc(as(user), "users", user), profile());
const at = (iso: string) => Timestamp.fromDate(new Date(iso));
const stamps = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
const edit = (change: DocumentData) => ({ ...change, updatedAt: serverTimestamp() });

type Case = {
  valid: DocumentData;
  change: DocumentData;
  refused: [string, DocumentData][];
};

const cases: Record<(typeof COLLECTIONS)[number], Case> = {
  episodes: {
    valid: {
      type: "migraine",
      status: "ended",
      startAt: at("2026-12-20T16:30:00Z"),
      startPrecision: "exact",
      startDate: "2026-12-20",
      endAt: at("2026-12-20T21:00:00Z"),
      endPrecision: "approximate",
      endDate: "2026-12-21",
      timeZone: "Asia/Kolkata",
      painPeak: 7,
      symptomIds: ["nausea"],
      impact: "in_bed",
      notes: null,
      detailsDismissed: false,
    },
    change: { painPeak: 0 },
    refused: [
      ["an unknown type", { type: "cluster" }],
      ["severity above 10", { painPeak: 11 }],
      ["negative severity", { painPeak: -1 }],
      ["severity with a fraction", { painPeak: 6.5 }],
      ["severity as text", { painPeak: "7" }],
      ["an ongoing episode with an end", { status: "ongoing" }],
      ["an end date before the start date", { endDate: "2026-12-19" }],
      ["an end before the start", { endAt: at("2026-12-20T16:00:00Z") }],
      ["an end time without its precision", { endPrecision: null }],
      ["a time on a date-only end", { endPrecision: "dateOnly" }],
      ["a start in the future", { startAt: Timestamp.fromMillis(Date.now() + 3 * 86_400_000) }],
      ["a malformed date", { startDate: "20/12/2026" }],
      ["too many symptoms", { symptomIds: Array(51).fill("x") }],
      ["symptoms that are not a list", { symptomIds: "nausea" }],
      ["an unknown impact", { impact: "bad" }],
      ["oversized notes", { notes: "x".repeat(2001) }],
      ["empty notes instead of null", { notes: "" }],
    ],
  },
  medications: {
    valid: { name: "Example", category: "acute", usualDose: "1 tablet", archived: false },
    change: { archived: true },
    refused: [
      ["an empty name", { name: "" }],
      ["an oversized name", { name: "x".repeat(101) }],
      ["an unknown category", { category: "herbal" }],
      ["an oversized dose", { usualDose: "x".repeat(61) }],
      ["a wrong type", { archived: "no" }],
    ],
  },
  medicationLogs: {
    valid: {
      medicationId: "m1",
      medicationName: "Example",
      category: "acute",
      dose: "1 tablet",
      takenAt: at("2026-12-20T17:00:00Z"),
      takenPrecision: "exact",
      takenDate: "2026-12-20",
      timeZone: "Asia/Kolkata",
      episodeId: null,
      effect: null,
      notes: null,
    },
    change: { effect: "good" },
    refused: [
      ["an unknown effect", { effect: "great" }],
      ["a dose in the future", { takenAt: Timestamp.fromMillis(Date.now() + 3 * 86_400_000) }],
      ["oversized notes", { notes: "x".repeat(501) }],
      ["an oversized reference", { episodeId: "x".repeat(65) }],
      ["no medication", { medicationId: null }],
    ],
  },
  customOptions: {
    valid: { kind: "symptom", label: "Ringing ears", archived: false },
    change: { label: "Ringing" },
    refused: [
      ["a kind from a later release", { kind: "trigger" }],
      ["an oversized label", { label: "x".repeat(41) }],
      ["an empty label", { label: "" }],
    ],
  },
};

describe.each(COLLECTIONS)("%s", (name) => {
  const { valid, change, refused } = cases[name];
  const record = (user: string, owner = user) => doc(as(user), "users", owner, name, "r1");
  const fields = () => ({ ...valid, ...stamps() });

  it("lets the owner create, read, list, change and delete", async () => {
    await consent("ana");
    await assertSucceeds(setDoc(record("ana"), fields()));
    expect((await assertSucceeds(getDoc(record("ana")))).exists()).toBe(true);
    const list = await assertSucceeds(getDocs(collection(as("ana"), "users", "ana", name)));
    expect(list.size).toBe(1);
    await assertSucceeds(updateDoc(record("ana"), edit(change)));
    await assertSucceeds(deleteDoc(record("ana")));
  });

  it("refuses everyone else, even with the record's ID", async () => {
    await consent("ana");
    await consent("ben");
    await setDoc(record("ana"), fields());
    for (const db of [as("ben"), env.unauthenticatedContext().firestore()]) {
      const target = doc(db, "users", "ana", name, "r1");
      await assertFails(getDoc(target));
      await assertFails(getDocs(collection(db, "users", "ana", name)));
      await assertFails(setDoc(target, fields()));
      await assertFails(setDoc(doc(db, "users", "ana", name, "r2"), fields()));
      await assertFails(updateDoc(target, edit(change)));
      await assertFails(deleteDoc(target));
    }
  });

  it("refuses writes before consent, and accepts them in the same batch", async () => {
    await assertFails(setDoc(record("ana"), fields()));
    const db = as("ana");
    const together = writeBatch(db);
    together.set(doc(db, "users", "ana"), profile());
    together.set(doc(db, "users", "ana", name, "r1"), fields());
    await assertSucceeds(together.commit());
  });

  it.each([
    ...refused,
    ["an unknown field", { extra: 1 }],
    ["a creation time chosen by the browser", { createdAt: Timestamp.fromMillis(0) }],
  ] as [string, DocumentData][])("refuses %s, on create and on update", async (_, bad) => {
    await consent("ana");
    await assertFails(setDoc(record("ana"), { ...fields(), ...bad }));
    await setDoc(record("ana"), fields());
    await assertFails(updateDoc(record("ana"), edit(bad)));
  });

  it("refuses removing any field", async () => {
    await consent("ana");
    await setDoc(record("ana"), fields());
    for (const field of Object.keys(valid)) {
      await assertFails(updateDoc(record("ana"), edit({ [field]: deleteField() })));
    }
  });

  it("refuses an edit that does not update its time", async () => {
    await consent("ana");
    await setDoc(record("ana"), fields());
    await assertFails(updateDoc(record("ana"), change));
  });
});

describe("episode ends that must be accepted", () => {
  it.each([
    ["ongoing", { status: "ongoing", endAt: null, endPrecision: null, endDate: null }],
    ["ended, unknown when", { endAt: null, endPrecision: null, endDate: null }],
    ["ended on a date", { endAt: null, endPrecision: "dateOnly" }],
    [
      "date-only start, ended that morning",
      {
        startPrecision: "dateOnly",
        startAt: at("2026-12-20T06:30:00Z"),
        endAt: at("2026-12-20T02:30:00Z"),
        endPrecision: "exact",
        endDate: "2026-12-20",
      },
    ],
  ])("%s", async (_, change) => {
    await consent("ana");
    await assertSucceeds(
      setDoc(doc(as("ana"), "users/ana/episodes/e1"), {
        ...cases.episodes.valid,
        ...change,
        ...stamps(),
      }),
    );
  });
});
