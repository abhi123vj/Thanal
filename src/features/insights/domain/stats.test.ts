import { describe, expect, it } from "vitest";
import { DOSES, dose, episode, EPISODES, TODAY } from "./fixtures";
import { lastMonths } from "./ranges";
import { episodeStats, firstRecordDate, medicationStats, monthlyStats } from "./stats";

const range = { from: "2026-10-01", to: TODAY };

it("counts a range in whole months up to today", () => {
  expect(lastMonths(1, TODAY)).toEqual({ from: "2026-12-01", to: TODAY });
  expect(lastMonths(3, TODAY)).toEqual(range);
  expect(lastMonths(12, "2026-02-28")).toEqual({ from: "2025-03-01", to: "2026-02-28" });
});

describe("episodes, 1 October to 21 December", () => {
  const stats = episodeStats(EPISODES, range);

  it("counts episodes that start in the range", () => {
    // B C D E F G H I. A started on 30 September.
    expect(stats.episodes).toBe(8);
    expect(stats.startedBefore).toBe(1);
  });
  it("counts days by D-06", () => {
    // 1, 5, 31 Oct; 1, 20 Nov; 3, 19 Dec
    expect(stats.migraineDays).toBe(7);
    // and 10, 11, 12 Nov; 1 Dec
    expect(stats.headacheDays).toBe(11);
    // F has no known end; H is ongoing
    expect(stats.startDayOnly).toBe(2);
  });
  it("averages severity over answers only, and 0 is an answer", () => {
    // (6 + 0 + 8 + 5) / 4. A's 9 is outside the range.
    expect(stats.severity).toEqual({ count: 4, average: 4.75, max: 8 });
  });
  it("averages duration over known times only, approximate ones included", () => {
    // B 4 h, C 2 h, D 8 h, G 1.5 h: 15.5 / 4 = 3.875 h
    expect(stats.duration).toEqual({ count: 4, averageMs: 3.875 * 3_600_000 });
  });
  it("counts symptoms over episodes that have any", () => {
    expect(stats.symptoms.answered).toBe(3);
    expect(stats.symptoms.items).toEqual([
      { id: "nausea", count: 3 },
      { id: "fatigue", count: 1 },
      { id: "light_sensitivity", count: 1 },
    ]);
  });
  it("counts impact answers and blanks", () => {
    expect(stats.impact).toEqual({
      normal: 1, reduced: 0, mostly_stopped: 0, in_bed: 2, notRecorded: 5,
    });
  });
});

describe("minimums", () => {
  const all = { from: "2026-01-01", to: "2026-01-31" };
  const some = (pains: (number | null)[]) =>
    episodeStats(
      pains.map((painPeak, i) =>
        episode(String(i), ["2026-01-05", "10:00"], ["2026-01-05", "11:00"], { painPeak }),
      ),
      all,
    );
  it("hides averages below 3 and shows the maximum from 1", () => {
    expect(some([7, 3, null]).severity).toEqual({ count: 2, average: null, max: 7 });
    expect(some([7, 3, null]).duration.averageMs).toBe(3_600_000);
    expect(some([7]).duration).toEqual({ count: 1, averageMs: null });
    expect(some([0]).severity).toEqual({ count: 1, average: null, max: 0 });
    expect(some([null]).severity).toEqual({ count: 0, average: null, max: null });
    expect(some([0, 0, 0]).severity).toEqual({ count: 3, average: 0, max: 0 });
  });
  it("is all zeros and blanks for nothing", () => {
    expect(some([])).toMatchObject({ episodes: 0, migraineDays: 0, headacheDays: 0 });
  });
});

describe("medication", () => {
  it("counts distinct days and doses in the range", () => {
    // Doses 2 to 6 on 5 Oct, 31 Oct and 19 Dec
    expect(medicationStats(DOSES, range)).toEqual({
      days: 3,
      doses: 5,
      // Doses 2 and 3 were both for B.
      episodes: 1,
      categories: {
        acute: { days: 3, doses: 5 }, preventive: { days: 0, doses: 0 }, other: { days: 0, doses: 0 },
      },
      medications: [
        {
          name: "Ibuprofen", medicationIds: ["m2"], category: "acute", categories: ["acute"], days: 1, doses: 1,
          episodes: 0, amounts: [], effects: { none: 1, some: 0, good: 0, notRecorded: 0 },
        },
        {
          name: "Sumatriptan", medicationIds: ["m1"], category: "acute", categories: ["acute"], days: 3, doses: 4,
          episodes: 1, amounts: ["50 mg"], effects: { none: 0, some: 1, good: 2, notRecorded: 1 },
        },
      ],
    });
  });
  it("goes by the name recorded with the dose", () => {
    const { medications } = medicationStats(
      [
        dose("1", ["2026-11-01"], { medicationId: "old", medicationName: "Naproxen" }),
        dose("2", ["2026-11-02"], { medicationId: "new", medicationName: "naproxen" }),
        dose("3", ["2026-11-03"], { medicationId: "new", medicationName: "Paracetamol" }),
      ],
      range,
    );
    expect(medications.map((m) => [m.name, m.doses])).toEqual([["Naproxen", 2], ["Paracetamol", 1]]);
  });
});

describe("months", () => {
  const months = (from: string, to: string, episodes = EPISODES, doses = DOSES) =>
    monthlyStats(episodes, { from, to }, TODAY, firstRecordDate(episodes, doses), [], doses);

  it("splits days at month boundaries, and adds up to the whole range", () => {
    expect(months(range.from, range.to)).toEqual([
      { month: "2026-10", since: null, coverage: "full", episodes: 3, migraineDays: 3, headacheDays: 3 },
      { month: "2026-11", since: null, coverage: "full", episodes: 2, migraineDays: 2, headacheDays: 5 },
      { month: "2026-12", since: null, coverage: "soFar", episodes: 3, migraineDays: 2, headacheDays: 3 },
    ]);
  });
  it("has no data before the first record, and no figures for a later month with nothing", () => {
    const list = [
      episode("1", ["2026-09-15", "10:00"], "unknown"),
      episode("2", ["2026-11-15", "10:00"], "unknown"),
    ];
    expect(months("2026-08-01", TODAY, list, []).map((m) => [m.coverage, m.headacheDays])).toEqual([
      ["none", null], ["full", 1], ["empty", null], ["full", 1], ["empty", null],
    ]);
    // A dose in October is a record, so October has 0 headache days, not "nothing recorded".
    const withDose = months("2026-08-01", TODAY, list, [dose("d", ["2026-10-03"])]);
    expect(withDose.map((m) => [m.coverage, m.headacheDays])).toEqual([
      ["none", null], ["full", 1], ["full", 0], ["full", 1], ["empty", null],
    ]);
  });
  it("says when recording began partway through a month", () => {
    const list = [episode("1", ["2026-12-21", "10:00"], ["2026-12-21", "11:00"])];
    expect(months("2026-10-01", TODAY, list, [])).toEqual([
      { month: "2026-10", since: null, coverage: "none", episodes: null, migraineDays: null, headacheDays: null },
      { month: "2026-11", since: null, coverage: "none", episodes: null, migraineDays: null, headacheDays: null },
      { month: "2026-12", since: "2026-12-21", coverage: "soFar", episodes: 1, migraineDays: 1, headacheDays: 1 },
    ]);
  });
  it("counts a dose as a first record", () => {
    expect(firstRecordDate([], [dose("1", ["2026-11-03"])])).toBe("2026-11-03");
    expect(firstRecordDate([], [])).toBeNull();
    expect(months("2026-12-01", TODAY, [], [])[0]?.coverage).toBe("none");
  });
  it("marks months cut short by a chosen range", () => {
    expect(months("2026-10-05", "2026-12-10").map((m) => m.coverage)).toEqual([
      "partial", "full", "partial",
    ]);
  });
});
