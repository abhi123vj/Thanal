import { getText } from "@/lib/i18n";
import { describe, expect, it } from "vitest";
import type { CheckIn } from "../../check-ins/domain/check-in";
import { countDays } from "../../episodes/domain/days";
import { episode, ZONE } from "./fixtures";
import { previousRange, rangeError } from "./ranges";
import { checkInStats, episodeStats, firstRecordDate, monthlyStats } from "./stats";

const checkIn = (date: string, answers: Partial<CheckIn> = {}): CheckIn => ({
  id: date,
  date,
  timeZone: ZONE,
  hadHeadache: null,
  hadMigraine: null,
  wellbeing: null,
  sleepQuality: null,
  stress: null,
  hydration: null,
  customFactors: {},
  ...answers,
});

const december = { from: "2026-12-01", to: "2026-12-21" };
const episodes = [
  episode("A", ["2026-12-03", "08:00"], ["2026-12-03", "12:00"], {
    type: "migraine",
    triggerIds: ["stress", "lack_of_sleep"],
    painLocationIds: ["forehead"],
  }),
  episode("B", ["2026-12-10", "08:00"], ["2026-12-10", "09:00"], {
    type: "headache",
    triggerIds: ["stress", "stress"],
  }),
  episode("C", ["2026-12-15"], "unknown", { type: "unsure" }),
];

describe("days with check-ins (D-41)", () => {
  it("adds a day that a check-in says had a headache or a migraine", () => {
    const days = countDays(episodes, december.from, december.to, [
      checkIn("2026-12-05", { hadHeadache: true }),
      checkIn("2026-12-06", { hadMigraine: true, hadHeadache: false }),
    ]);
    expect([...days.headache].sort()).toEqual([
      "2026-12-03", "2026-12-05", "2026-12-06", "2026-12-10", "2026-12-15",
    ]);
    // Migraine without head pain is still a migraine day.
    expect([...days.migraine].sort()).toEqual(["2026-12-03", "2026-12-06"]);
    expect([...days.fromCheckIns].sort()).toEqual(["2026-12-05", "2026-12-06"]);
  });

  it("never removes a day an episode counts, and ignores days outside the range", () => {
    const days = countDays(episodes, december.from, december.to, [
      checkIn("2026-12-03", { hadHeadache: false, hadMigraine: false }),
      checkIn("2026-12-10", { hadHeadache: true }),
      checkIn("2026-11-30", { hadHeadache: true }),
    ]);
    expect(days.headache.has("2026-12-03")).toBe(true);
    expect(days.migraine.has("2026-12-03")).toBe(true);
    expect(days.fromCheckIns.size).toBe(0);
    expect(days.headache.has("2026-11-30")).toBe(false);
  });

  it("reaches the statistics and the months", () => {
    const reported = [checkIn("2026-12-20", { hadMigraine: true })];
    const stats = episodeStats(episodes, december, reported);
    expect(stats).toMatchObject({ migraineDays: 2, headacheDays: 4, checkInOnlyDays: 1 });
    expect(stats.episodes).toBe(3);
    const [month] = monthlyStats(episodes, december, "2026-12-21", "2026-12-03", reported);
    expect(month).toMatchObject({ migraineDays: 2, headacheDays: 4 });
  });

  it("starts the record at the first check-in if that came first", () => {
    expect(firstRecordDate(episodes, [], [checkIn("2026-11-02")])).toBe("2026-11-02");
  });
});

describe("possible triggers and locations", () => {
  const stats = episodeStats(episodes, december);
  it("counts each episode once per trigger, out of those with any recorded", () => {
    expect(stats.triggers).toEqual({
      answered: 2,
      items: [
        { id: "stress", count: 2 },
        { id: "lack_of_sleep", count: 1 },
      ],
    });
  });
  it("counts locations the same way", () => {
    expect(stats.locations).toEqual({ answered: 1, items: [{ id: "forehead", count: 1 }] });
  });
});

it("counts relief once an episode, with every answer to whether it helped", () => {
  const helped = (id: string, day: string, answer: "yes" | "some" | "no" | null) =>
    episode(id, [day, "08:00"], "unknown", {
      reliefMethods: [{ id: "rest", helped: answer }],
    });
  const { relief } = episodeStats(
    [
      helped("1", "2026-12-01", "yes"), helped("2", "2026-12-02", "yes"),
      helped("3", "2026-12-03", "no"), helped("4", "2026-12-04", null),
      episode("5", ["2026-12-05"], "unknown", {
        reliefMethods: [{ id: "relaxation", helped: "some" }, { id: "rest", helped: "some" }],
      }),
      helped("before", "2026-11-30", "yes"), episode("6", ["2026-12-06"], "unknown"),
    ],
    december,
  );
  expect(relief).toEqual({
    answered: 5,
    items: [
      { id: "rest", count: 5, helped: { yes: 2, some: 1, no: 1, notRecorded: 1 } },
      { id: "relaxation", count: 1, helped: { yes: 0, some: 1, no: 0, notRecorded: 0 } },
    ],
  });
});

it("counts a day without migraine only from an explicit no that nothing contradicts", () => {
  const no = { hadMigraine: false };
  const { noMigraineDays } = checkInStats(
    [
      checkIn("2026-12-01", no),
      checkIn("2026-12-02", { ...no, hadHeadache: true }),
      checkIn("2026-12-03", no), // A migraine is logged.
      checkIn("2026-12-10", no), // Only a headache is logged.
      checkIn("2026-12-15", no), // The person was not sure.
      checkIn("2026-12-16", { hadHeadache: false }), // Not asked about migraine.
      checkIn("2026-11-30", no), // Outside the range.
    ],
    episodes,
    december,
  );
  expect(noMigraineDays).toBe(3);
});

it("explains a range that cannot be used", () => {
  const today = "2026-12-21";
  const error = (from: string, to: string) => {
    const problem = rangeError({ from, to }, today);
    return problem && getText("en").t(`problems.${problem}`);
  };
  expect(error("2026-12-01", today)).toBeNull();
  expect(error("", today)).toBe("Choose both dates.");
  expect(error("0202-01-01", today)).toBe("Check the year.");
  expect(error("2026-12-02", "2026-12-01")).toBe("The first day is after the last day.");
  expect(error("2026-12-01", "2026-12-22")).toBe("The last day cannot be after today.");
});

describe("check-in figures", () => {
  const list = [
    checkIn("2026-12-01", { hadHeadache: false, wellbeing: 4, customFactors: { f1: 2 } }),
    checkIn("2026-12-02", { hadHeadache: false, hadMigraine: null, wellbeing: 2 }),
    // An episode is logged on this day, so it is not a clear day.
    checkIn("2026-12-03", { hadHeadache: false, wellbeing: 3, stress: 5 }),
    checkIn("2026-12-04", { hadHeadache: false, hadMigraine: true }),
    checkIn("2026-11-30", { hadHeadache: false, wellbeing: 5 }),
  ];
  const stats = checkInStats(list, episodes, december);

  it("counts days checked in, and clear days that nothing contradicts", () => {
    expect(stats.days).toBe(4);
    expect(stats.clearDays).toBe(2);
  });
  it("averages a score only from 3 answers up", () => {
    expect(stats.scales.wellbeing).toEqual({ count: 3, average: 3 });
    expect(stats.scales.stress).toEqual({ count: 1, average: null });
    expect(stats.scales.hydration).toEqual({ count: 0, average: null });
    expect(stats.custom).toEqual([{ id: "f1", summary: { count: 1, average: null } }]);
  });
});

it("compares with the same number of days just before (REP-6)", () => {
  expect(previousRange(december)).toEqual({ from: "2026-11-10", to: "2026-11-30" });
  expect(previousRange({ from: "2026-03-01", to: "2026-03-01" })).toEqual({
    from: "2026-02-28",
    to: "2026-02-28",
  });
});
