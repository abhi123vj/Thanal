import { describe, expect, it } from "vitest";
import { newEpisode, startedOn, endedOn } from "../../episodes/domain/episode";
import {
  describeTaken,
  episodeChoices,
  findSameName,
  isInFuture,
  medicationChoices,
  takenOn,
} from "./doses";
import { doseFieldsSchema, type Medication, newDose } from "./medication";
import { getText } from "@/lib/i18n";

const en = getText("en", "24");

const med = (id: string, archived = false): Medication => ({
  id,
  name: `Medication ${id}`,
  category: "acute",
  usualDose: null,
  archived,
  startedOn: null,
  stoppedOn: null,
});
const at = (iso: string) => new Date(iso);

describe("medicationChoices", () => {
  it("puts the most recently taken first, then the rest in the order given", () => {
    const doses = [
      { medicationId: "c", takenAt: at("2026-12-01T10:00:00Z") },
      { medicationId: "d", takenAt: at("2026-12-20T10:00:00Z") },
      { medicationId: "c", takenAt: at("2026-12-10T10:00:00Z") },
    ];
    const given = [med("a"), med("b"), med("c"), med("d")];
    expect(medicationChoices(given, doses).map((m) => m.id)).toEqual(["d", "c", "a", "b"]);
    expect(given.map((m) => m.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("leaves out archived ones, however recent", () => {
    const doses = [{ medicationId: "a", takenAt: at("2026-12-20T10:00:00Z") }];
    expect(medicationChoices([med("a", true), med("b")], doses).map((m) => m.id)).toEqual(["b"]);
  });
});

describe("takenOn", () => {
  it.each([
    ["22:00", false, "exact", "2026-12-20T16:30:00.000Z"],
    ["22:00", true, "approximate", "2026-12-20T16:30:00.000Z"],
    [null, true, "dateOnly", "2026-12-20T06:30:00.000Z"],
  ] as const)("time %s, approximate %s", (time, approximate, precision, instant) => {
    const taken = takenOn("2026-12-20", time, "Asia/Kolkata", approximate);
    expect(taken.takenPrecision).toBe(precision);
    expect(taken.takenAt.toISOString()).toBe(instant);
    const base = newDose(med("a"), new Date(), "Asia/Kolkata", null);
    expect(doseFieldsSchema.safeParse({ ...base, ...taken }).success).toBe(true);
  });
});

describe("isInFuture", () => {
  const now = at("2026-12-20T03:00:00Z"); // 08:30 in Kolkata, still the 19th in New York
  it("compares times to the minute they name", () => {
    const zone = "Asia/Kolkata";
    expect(isInFuture(takenOn("2026-12-20", "08:30", zone, false), zone, now)).toBe(false);
    expect(isInFuture(takenOn("2026-12-20", "08:31", zone, false), zone, now)).toBe(true);
  });
  it("compares a date alone to today in its own zone", () => {
    const today = takenOn("2026-12-20", null, "Asia/Kolkata", false);
    expect(isInFuture(today, "Asia/Kolkata", now)).toBe(false);
    const there = takenOn("2026-12-20", null, "America/New_York", false);
    expect(isInFuture(there, "America/New_York", now)).toBe(true);
  });
});

describe("describeTaken", () => {
  const zone = "Asia/Kolkata";
  it.each([
    ["22:05", false, "20 December 2026, 22:05"],
    ["22:05", true, "20 December 2026, about 22:05"],
    [null, false, "20 December 2026"],
  ] as const)("%s, approximate %s", (time, approximate, text) => {
    const taken = takenOn("2026-12-20", time, zone, approximate);
    expect(describeTaken(en, { ...taken, timeZone: zone })).toBe(text);
  });
});

it("findSameName ignores case, spaces and the medication itself", () => {
  const list = [med("a"), med("b", true)];
  expect(findSameName(" medication A ", list)?.id).toBe("a");
  expect(findSameName("Medication b", list)?.id).toBe("b");
  expect(findSameName("Medication a", list, "a")).toBeUndefined();
});

it("episodeChoices offers ongoing and recent episodes only", () => {
  const zone = "UTC";
  const base = newEpisode(at("2026-12-01T10:00:00Z"), zone);
  const past = (id: string, day: string) => ({
    ...base,
    ...startedOn(day, "10:00", zone),
    ...endedOn(day, "12:00", zone),
    id,
  });
  const episodes = [
    past("later", "2026-12-21"),
    past("same", "2026-12-20"),
    past("before", "2026-12-19"),
    past("old", "2026-12-18"),
    { ...base, id: "ongoing" },
  ];
  expect(episodeChoices(episodes, "2026-12-20").map((e) => e.id)).toEqual([
    "same",
    "before",
    "ongoing",
  ]);
});
