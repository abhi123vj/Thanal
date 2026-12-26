import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  disableNetwork,
  doc,
  enableNetwork,
  type Firestore,
  getDoc,
  setDoc,
  waitForPendingWrites,
} from "firebase/firestore";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { saveCheckIn } from "@/features/check-ins/data/check-ins";
import { createEpisode, deleteEpisode, updateEpisode } from "@/features/episodes/data/episodes";
import { endedAt, newEpisode } from "@/features/episodes/domain/episode";
import { correctDoses, createDose, createMedication } from "@/features/medications/data/medications";
import { newDose } from "@/features/medications/domain/medication";
import {
  discardFailures,
  getWriteStatus,
  type Records,
  retryFailures,
  watchRecords,
  watchWriteStatus,
} from "@/features/records/data/records";
import { profile, startEnvironment } from "./environment";

// The real data layer, with its connection swapped for a simulated device.
const device = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/lib/firebase/firestore", () => ({ getDb: () => device.db }));
const connect = (db: Firestore) => {
  device.db = db;
};

let env: RulesTestEnvironment;
let phone: Firestore;
let laptop: Firestore;
const stops: (() => void)[] = [];

beforeAll(async () => {
  env = await startEnvironment("demo-thanal-sync");
});
beforeEach(async () => {
  await env.clearFirestore();
  phone = env.authenticatedContext("ana").firestore() as unknown as Firestore;
  laptop = env.authenticatedContext("ana").firestore() as unknown as Firestore;
  await setDoc(doc(phone, "users/ana"), profile());
});
afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  discardFailures();
});
afterAll(() => env?.cleanup());

function watch(db: Firestore) {
  connect(db);
  const seen: { now?: Records } = {};
  stops.push(watchRecords("ana", (records) => (seen.now = records)));
  return seen;
}
const ready = (seen: { now?: Records }) =>
  vi.waitFor(() => expect(seen.now?.isComplete).toBe(true), { timeout: 5000 });
const zone = "Asia/Kolkata";

describe("offline", () => {
  it("shows an entry at once, then sends it exactly once", async () => {
    const onPhone = watch(phone);
    await ready(onPhone);
    await disableNetwork(phone);

    const id = createEpisode("ana", newEpisode(new Date(), zone));
    await vi.waitFor(() => expect(onPhone.now?.episodes).toHaveLength(1));
    const episode = onPhone.now!.episodes[0]!;
    updateEpisode("ana", episode, { painPeak: 7, symptomIds: ["nausea"] });
    await vi.waitFor(() => expect(onPhone.now?.episodes[0]?.painPeak).toBe(7));
    expect(onPhone.now).toMatchObject({ hasUnsynced: true, failedCount: 0 });
    expect(onPhone.now?.pendingIds.has(id)).toBe(true);

    await enableNetwork(phone);
    await waitForPendingWrites(phone);
    await vi.waitFor(() => expect(onPhone.now?.hasUnsynced).toBe(false));

    const onLaptop = watch(laptop);
    await ready(onLaptop);
    expect(onLaptop.now?.episodes).toMatchObject([
      { id, painPeak: 7, symptomIds: ["nausea"], status: "ongoing" },
    ]);
  });
});

describe("two devices", () => {
  it("keeps edits to different fields made while both were offline", async () => {
    const onPhone = watch(phone);
    const id = createEpisode("ana", newEpisode(new Date(), zone));
    await waitForPendingWrites(phone);
    const onLaptop = watch(laptop);
    await ready(onLaptop);
    await vi.waitFor(() => expect(onPhone.now?.episodes).toHaveLength(1));
    await Promise.all([disableNetwork(phone), disableNetwork(laptop)]);

    connect(phone);
    updateEpisode("ana", onPhone.now!.episodes[0]!, { painPeak: 4 });
    connect(laptop);
    updateEpisode("ana", onLaptop.now!.episodes[0]!, endedAt(new Date(), zone));

    await Promise.all([enableNetwork(phone), enableNetwork(laptop)]);
    for (const seen of [onPhone, onLaptop]) {
      await vi.waitFor(
        () => expect(seen.now?.episodes).toMatchObject([{ id, painPeak: 4, status: "ended" }]),
        { timeout: 5000 },
      );
    }
  });
});

describe("a refused write", () => {
  it("stays visible, and is saved with its edits on retry", async () => {
    const onPhone = watch(phone);
    await ready(onPhone);
    await env.withSecurityRulesDisabled((admin) =>
      admin.firestore().doc("users/ana").delete(),
    );
    const id = createEpisode("ana", newEpisode(new Date(), zone));
    await vi.waitFor(() => expect(onPhone.now?.failedCount).toBe(1), { timeout: 5000 });
    expect(onPhone.now?.episodes).toMatchObject([{ id }]);

    updateEpisode("ana", onPhone.now!.episodes[0]!, { painPeak: 5 });
    await vi.waitFor(() => expect(onPhone.now?.failedCount).toBe(2), { timeout: 5000 });
    expect(onPhone.now?.episodes).toMatchObject([{ id, painPeak: 5 }]);
    expect(onPhone.now?.hasUnsynced).toBe(true);

    await setDoc(doc(phone, "users/ana"), profile());
    retryFailures();
    await waitForPendingWrites(phone);
    const saved = await getDoc(doc(laptop, "users/ana/episodes", id));
    expect(saved.data()).toMatchObject({ painPeak: 5 });
    expect(onPhone.now?.failedCount).toBe(0);
  });
});

it("does not put a refused older edit back over a newer one", async () => {
  const onPhone = watch(phone);
  await ready(onPhone);
  const id = createEpisode("ana", newEpisode(new Date(), zone));
  await waitForPendingWrites(phone);
  await vi.waitFor(() => expect(onPhone.now?.episodes).toHaveLength(1));
  const episode = onPhone.now!.episodes[0]!;
  await env.withSecurityRulesDisabled((admin) => admin.firestore().doc("users/ana").delete());
  updateEpisode("ana", episode, { painPeak: 3, notes: "Dark room" });
  await vi.waitFor(() => expect(onPhone.now?.failedCount).toBe(1), { timeout: 5000 });
  await setDoc(doc(phone, "users/ana"), profile());

  updateEpisode("ana", episode, { painPeak: 5 });
  await waitForPendingWrites(phone);
  // The rest of the refused edit still needs attention.
  expect(onPhone.now?.failedCount).toBe(1);
  retryFailures();
  await waitForPendingWrites(phone);
  const saved = await getDoc(doc(laptop, "users/ana/episodes", id));
  expect(saved.data()).toMatchObject({ painPeak: 5, notes: "Dark room" });
});

describe("outstanding", () => {
  it("lasts until the newest of several edits is accepted", async () => {
    const onPhone = watch(phone);
    await ready(onPhone);
    await vi.waitFor(() => expect(getWriteStatus().outstanding).toBe(false));
    const id = createEpisode("ana", newEpisode(new Date(), zone));
    await vi.waitFor(() => expect(onPhone.now?.episodes).toHaveLength(1));
    const accepted: (number | null)[] = [];
    const stop = watchWriteStatus(() => {
      const { outstanding, lastAcceptedAt } = getWriteStatus();
      if (!outstanding) accepted.push(lastAcceptedAt);
    });
    for (const painPeak of [1, 2, 3, 4]) {
      updateEpisode("ana", onPhone.now!.episodes[0]!, { painPeak });
    }
    expect(getWriteStatus().outstanding).toBe(true);
    await vi.waitFor(() => expect(accepted.length).toBeGreaterThan(0), { timeout: 5000 });
    stop();
    const saved = await getDoc(doc(laptop, "users/ana/episodes", id));
    expect(saved.data()).toMatchObject({ painPeak: 4 });
    expect(getWriteStatus().lastSyncedAt).not.toBeNull();
  });

  it("covers a deletion, which no list can show", async () => {
    const onPhone = watch(phone);
    await ready(onPhone);
    const id = createEpisode("ana", newEpisode(new Date(), zone));
    await waitForPendingWrites(phone);
    await disableNetwork(phone);
    deleteEpisode("ana", id, []);
    await vi.waitFor(() => expect(onPhone.now?.episodes).toHaveLength(0));
    expect(onPhone.now?.hasUnsynced).toBe(false);
    expect(getWriteStatus().outstanding).toBe(true);
    await enableNetwork(phone);
    await vi.waitFor(() => expect(getWriteStatus().outstanding).toBe(false), { timeout: 5000 });
  });
});

it("keeps doses, without their link, when their episode is deleted", async () => {
  const onPhone = watch(phone);
  const id = createEpisode("ana", newEpisode(new Date(), zone));
  const medication = createMedication("ana", {
    name: "Example",
    category: "acute",
    usualDose: null,
    archived: false,
    startedOn: null,
    stoppedOn: null,
  });
  createDose("ana", newDose(medication, new Date(), zone, id));
  createDose("ana", newDose(medication, new Date(), zone, null));
  await vi.waitFor(() => expect(onPhone.now?.doses).toHaveLength(2));
  deleteEpisode("ana", id, onPhone.now!.doses);
  await waitForPendingWrites(phone);
  await vi.waitFor(() => expect(onPhone.now?.hasUnsynced).toBe(false));
  expect(onPhone.now).toMatchObject({ episodes: [], failedCount: 0 });
  expect(onPhone.now?.doses.map((d) => d.episodeId)).toEqual([null, null]);
});

describe("check-ins on two devices", () => {
  it("keeps the answers both made offline for the same day (D-41)", async () => {
    const onPhone = watch(phone);
    await ready(onPhone);
    await disableNetwork(phone);
    saveCheckIn("ana", undefined, "2026-12-20", zone, { stress: 2, hadHeadache: false });

    const onLaptop = watch(laptop);
    await ready(onLaptop);
    await disableNetwork(laptop);
    saveCheckIn("ana", undefined, "2026-12-20", zone, { wellbeing: 4 });

    await enableNetwork(phone);
    await waitForPendingWrites(phone);
    await enableNetwork(laptop);
    await waitForPendingWrites(laptop);

    const saved = (await getDoc(doc(phone, "users/ana/checkIns/2026-12-20"))).data();
    expect(saved).toMatchObject({ stress: 2, hadHeadache: false, wellbeing: 4 });
    await vi.waitFor(
      () => expect(onPhone.now?.checkIns[0]).toMatchObject({ stress: 2, wellbeing: 4 }),
      { timeout: 5000 },
    );
  });
});

it("corrects hundreds of logged doses at once, and nothing else about them", async () => {
  connect(phone);
  const fields = {
    name: "Example", category: "acute" as const, usualDose: null, archived: false,
    startedOn: null, stoppedOn: null,
  };
  const medication = createMedication("ana", fields);
  const doses = Array.from({ length: 450 }, () => {
    const logged = newDose(medication, new Date("2026-12-01T05:00:00Z"), "Asia/Kolkata", null);
    return { ...logged, id: createDose("ana", logged) };
  });
  await waitForPendingWrites(phone);
  correctDoses("ana", doses, { name: "Example", category: "preventive" });
  await waitForPendingWrites(phone);
  expect(getWriteStatus()).toMatchObject({ outstanding: false });
  for (const { id } of [doses[0]!, doses[449]!]) {
    expect((await getDoc(doc(laptop, `users/ana/medicationLogs/${id}`))).data()).toMatchObject({
      category: "preventive", medicationName: "Example", takenDate: "2026-12-01", effect: null,
    });
  }
}, 60_000);
