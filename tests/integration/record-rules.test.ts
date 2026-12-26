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
  /** Two record IDs. Check-ins use their date. */
  ids?: [string, string];
  /** Fields a record may lack: added in a later release, or optional answers. */
  optional?: string[];
};

/** What v1.1 to v1.7 added. Records from v1.0 lack them, and stay valid. */
const episodeDetails = {
  updates: [
    {
      id: "u1", at: at("2026-12-20T17:00:00Z"), pain: 6, symptomIds: ["nausea"],
      painLocationIds: ["temple_left"], note: "Lying down",
    },
  ],
  painLocationIds: ["forehead", "temple_left"],
  painQualityIds: ["throbbing"],
  triggerIds: ["stress", "3f0c1c0e-6f0f-4c39-9a55-0d8e4b8f7a21"],
  aura: { present: "yes", typeIds: ["visual"] },
  reliefMethods: [{ id: "dark_room", helped: "some" }],
  warning: { present: "yes", signIds: ["yawning"], lead: "1h_to_6h" },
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
      ...episodeDetails,
    },
    optional: Object.keys(episodeDetails),
    change: { painPeak: 0, aura: null, warning: null },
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
      ["too many locations", { painLocationIds: Array(21).fill("x") }],
      ["locations that are not a list", { painLocationIds: "forehead" }],
      ["too many pain characteristics", { painQualityIds: Array(11).fill("x") }],
      ["too many triggers", { triggerIds: Array(51).fill("x") }],
      ["an unknown aura answer", { aura: { present: "maybe", typeIds: [] } }],
      ["an aura without its types", { aura: { present: "yes" } }],
      ["an aura with an unknown field", { aura: { present: "no", typeIds: [], when: 1 } }],
      ["an aura that is not a map", { aura: "yes" }],
      ["an unknown answer about signs", { warning: { present: "maybe", signIds: [], lead: null } }],
      ["signs without how long before", { warning: { present: "yes", signIds: [] } }],
      ["an unknown time before", { warning: { present: "yes", signIds: [], lead: "soon" } }],
      ["signs with an unknown field", { warning: { present: "no", signIds: [], lead: null, x: 1 } }],
      ["too many signs", { warning: { present: "yes", signIds: Array(31).fill("x"), lead: null } }],
      ["signs that are not a map", { warning: "yes" }],
      ["too many relief methods", { reliefMethods: Array(31).fill({ id: "rest", helped: null }) }],
      ["too many updates", { updates: Array(101).fill({ id: "u", pain: 1 }) }],
      ["updates that are not a list", { updates: { pain: 4 } }],
    ],
  },
  medications: {
    valid: {
      name: "Example",
      category: "preventive",
      usualDose: "1 tablet",
      archived: false,
      startedOn: "2026-10-01",
      stoppedOn: null,
    },
    optional: ["startedOn", "stoppedOn"],
    change: { archived: true, stoppedOn: "2026-12-01" },
    refused: [
      ["a malformed start date", { startedOn: "1 October" }],
      ["a stop date that is not a date", { stoppedOn: 20261201 }],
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
      sideEffects: "Drowsy",
    },
    optional: ["sideEffects"],
    change: { effect: "good", sideEffects: null },
    refused: [
      ["oversized side effects", { sideEffects: "x".repeat(501) }],
      ["empty side effects instead of null", { sideEffects: "" }],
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
      ["an unknown kind", { kind: "mood" }],
      ["an oversized label", { label: "x".repeat(41) }],
      ["an empty label", { label: "" }],
    ],
  },
  checkIns: {
    ids: ["2026-12-20", "2026-12-21"],
    valid: {
      date: "2026-12-20",
      timeZone: "Asia/Kolkata",
      hadHeadache: false,
      hadMigraine: null,
      wellbeing: 4,
      sleepQuality: 3,
      stress: 2,
      hydration: null,
      customFactors: { "3f0c1c0e-6f0f-4c39-9a55-0d8e4b8f7a21": 5 },
    },
    optional: [
      "hadHeadache", "hadMigraine", "wellbeing", "sleepQuality", "stress", "hydration",
      "customFactors",
    ],
    change: { hadHeadache: true, stress: null },
    refused: [
      ["another day's date", { date: "2026-12-19" }],
      ["a malformed date", { date: "20/12/2026" }],
      ["a score above 5", { wellbeing: 6 }],
      ["a score of 0", { sleepQuality: 0 }],
      ["a score with a fraction", { stress: 2.5 }],
      ["a yes or no as text", { hadMigraine: "yes" }],
      ["custom answers that are not a map", { customFactors: [5] }],
      [
        "too many custom answers",
        { customFactors: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`f${i}`, 3])) },
      ],
    ],
  },
};

describe.each(COLLECTIONS)("%s", (name) => {
  const { valid, change, refused, ids = ["r1", "r2"], optional = [] } = cases[name];
  const record = (user: string, owner = user) => doc(as(user), "users", owner, name, ids[0]);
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
      const target = doc(db, "users", "ana", name, ids[0]);
      await assertFails(getDoc(target));
      await assertFails(getDocs(collection(db, "users", "ana", name)));
      await assertFails(setDoc(target, fields()));
      await assertFails(setDoc(doc(db, "users", "ana", name, ids[1]), fields()));
      await assertFails(updateDoc(target, edit(change)));
      await assertFails(deleteDoc(target));
    }
  });

  it("refuses writes before consent, and accepts them in the same batch", async () => {
    await assertFails(setDoc(record("ana"), fields()));
    const db = as("ana");
    const together = writeBatch(db);
    together.set(doc(db, "users", "ana"), profile());
    together.set(doc(db, "users", "ana", name, ids[0]), fields());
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

  it("refuses removing any field that must be there", async () => {
    await consent("ana");
    await setDoc(record("ana"), fields());
    for (const field of Object.keys(valid).filter((f) => !optional.includes(f))) {
      await assertFails(updateDoc(record("ana"), edit({ [field]: deleteField() })));
    }
  });

  it("accepts a record without its optional fields, and adding them later", async () => {
    await consent("ana");
    const older = Object.fromEntries(
      Object.entries(valid).filter(([field]) => !optional.includes(field)),
    );
    await assertSucceeds(setDoc(record("ana"), { ...older, ...stamps() }));
    await assertSucceeds(updateDoc(record("ana"), edit(change)));
    if (optional.length) {
      const added = Object.fromEntries(optional.map((field) => [field, valid[field]]));
      await assertSucceeds(updateDoc(record("ana"), edit(added)));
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

describe("custom options", () => {
  it.each(["symptom", "trigger", "relief", "check_in_factor"])("accept the kind %s", async (kind) => {
    await consent("ana");
    await assertSucceeds(
      setDoc(doc(as("ana"), "users/ana/customOptions/o1"), {
        kind,
        label: "Example",
        archived: false,
        ...stamps(),
      }),
    );
  });

  it("refuse a change of kind", async () => {
    await consent("ana");
    const option = doc(as("ana"), "users/ana/customOptions/o1");
    await setDoc(option, { ...cases.customOptions.valid, ...stamps() });
    await assertFails(updateDoc(option, edit({ kind: "trigger" })));
  });
});

describe("check-ins from two devices on the same day", () => {
  it("keep the answers of both, whichever is saved first", async () => {
    await consent("ana");
    const day = doc(as("ana"), "users/ana/checkIns/2026-12-20");
    const base = { date: "2026-12-20", timeZone: "Asia/Kolkata" };
    await assertSucceeds(setDoc(day, { ...base, stress: 2, ...stamps() }, { merge: true }));
    await assertSucceeds(setDoc(day, { ...base, wellbeing: 4, ...stamps() }, { merge: true }));
    const saved = (await getDoc(day)).data();
    expect(saved).toMatchObject({ stress: 2, wellbeing: 4 });
  });

  it("refuse a creation time chosen by the browser on either", async () => {
    await consent("ana");
    const day = doc(as("ana"), "users/ana/checkIns/2026-12-20");
    const base = { date: "2026-12-20", timeZone: "Asia/Kolkata" };
    await setDoc(day, { ...base, ...stamps() });
    await assertFails(
      setDoc(
        day,
        { ...base, createdAt: Timestamp.fromMillis(0), updatedAt: serverTimestamp() },
        { merge: true },
      ),
    );
  });
});
