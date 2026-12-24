import { beforeEach, expect, it, vi } from "vitest";
import { updateProfile } from "@/features/account/data/profile";
import { updateMedication } from "@/features/medications/data/medications";
import type { Medication } from "@/features/medications/domain/medication";
import { commit } from "@/lib/firebase/records";
import { saveCheckIn } from "./check-ins";

vi.mock("@/lib/firebase/records", () => ({ commit: vi.fn() }));
const writes = () => vi.mocked(commit).mock.lastCall?.[0];
beforeEach(() => vi.mocked(commit).mockReset());

it("merges the first answers of a day this device has not seen", () => {
  saveCheckIn("ana", undefined, "2026-12-21", "Asia/Kolkata", { stress: 2 });
  expect(writes()).toEqual([
    {
      kind: "merge",
      path: "users/ana/checkIns/2026-12-21",
      data: { date: "2026-12-21", timeZone: "Asia/Kolkata", stress: 2 },
    },
  ]);
});

it("sends only the answer given once the day exists", () => {
  const current = {
    id: "2026-12-21", date: "2026-12-21", timeZone: "Asia/Kolkata", hadHeadache: null,
    hadMigraine: null, wellbeing: 3, sleepQuality: null, stress: 2, hydration: null,
    customFactors: {},
  };
  saveCheckIn("ana", current, "2026-12-21", "Asia/Kolkata", { wellbeing: null });
  expect(writes()).toEqual([
    { kind: "update", path: "users/ana/checkIns/2026-12-21", data: { wellbeing: null } },
  ]);
});

it("refuses an answer out of range before anything is saved", () => {
  expect(() =>
    saveCheckIn("ana", undefined, "2026-12-21", "Asia/Kolkata", { stress: 9 }),
  ).toThrow();
  expect(commit).not.toHaveBeenCalled();
});

// A schema made partial fills in its defaults: these must not overwrite what is stored.
it("changes only the fields asked for", () => {
  updateProfile("ana", { theme: "dark" });
  expect(writes()?.[0]).toMatchObject({ data: { theme: "dark" } });
  expect(Object.keys((writes()?.[0] as { data: object }).data)).toEqual(["theme"]);

  const medication: Medication = {
    id: "m1", name: "Example", category: "preventive", usualDose: null, archived: false,
    startedOn: "2026-10-01", stoppedOn: null,
  };
  updateMedication("ana", medication, { archived: true });
  expect((writes()?.[0] as { data: object }).data).toEqual({ archived: true });
});
