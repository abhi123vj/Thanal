import { expect, it } from "vitest";
import { dose, episode, TODAY } from "../../insights/domain/fixtures";
import { recentRange } from "../../insights/domain/ranges";
import { categoryStats, episodeStats, recordedTime } from "../../insights/domain/stats";

const DECEMBER = { from: "2026-12-01", to: TODAY };

it("counts recent days back from today, today included", () => {
  expect(recentRange("30days", TODAY)).toEqual({ from: "2026-11-22", to: TODAY });
  expect(recentRange("90days", TODAY)).toEqual({ from: "2026-09-23", to: TODAY });
  expect(recentRange("6months", TODAY)).toEqual({ from: "2026-06-22", to: TODAY });
  // No 31 February: the range starts after its last day.
  expect(recentRange("6months", "2026-08-31")).toEqual({ from: "2026-03-01", to: "2026-08-31" });
});

it("counts two episodes on a day as one migraine day, and shared time once", () => {
  const list = [
    episode("a", ["2026-12-05", "09:00"], ["2026-12-05", "12:00"]),
    episode("b", ["2026-12-05", "11:00"], ["2026-12-05", "13:00"]),
    episode("c", ["2026-12-20", "09:00"], "ongoing"),
    episode("d", ["2026-12-10"], ["2026-12-11"]),
    episode("e", ["2026-11-10", "09:00"], ["2026-11-10", "12:00"]),
  ];
  expect(episodeStats(list, DECEMBER)).toMatchObject({ episodes: 4, migraineDays: 4 });
  // Not the ongoing one, nor the one with dates only.
  expect(recordedTime(list, DECEMBER)).toEqual({ count: 2, ms: 4 * 3_600_000, approximate: false });
  expect(recordedTime([], DECEMBER)).toEqual({ count: 0, ms: 0, approximate: false });
});

it("keeps categories apart, and leaves out empty ones", () => {
  const doses = [
    dose("1", ["2026-12-05", "09:00"]),
    dose("2", ["2026-12-05", "20:00"]),
    dose("3", ["2026-12-06", "09:00"], { medicationName: "Propranolol", category: "preventive" }),
  ];
  expect(categoryStats(doses, DECEMBER).map(({ category, stats }) => [category, stats.doses, stats.days])).toEqual([
    ["acute", 2, 1], ["preventive", 1, 1],
  ]);
});
