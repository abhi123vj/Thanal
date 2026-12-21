import { describe, expect, it } from "vitest";
import { durationOf } from "../../episodes/domain/episode";
import { episode, EPISODES, TODAY } from "./fixtures";
import { formatDays } from "./ranges";
import { episodeSeries, monthComparison } from "./stats";
import { getText } from "@/lib/i18n";

const en = getText("en");

const range = { from: "2026-10-01", to: TODAY };

describe("episodeSeries", () => {
  it("has each recorded severity, oldest first, and keeps 0 apart from missing", () => {
    const { points, missing } = episodeSeries(EPISODES, range, (e) => e.painPeak);
    expect(points.map((p) => [p.id, p.date, p.value])).toEqual([
      ["B", "2026-10-05", 6], ["C", "2026-10-05", 0], ["D", "2026-10-31", 8], ["H", "2026-12-19", 5],
    ]);
    expect(missing).toBe(4);
  });

  it("has durations only where both times are known", () => {
    const { points, missing } = episodeSeries(EPISODES, range, durationOf);
    expect(points.map((p) => [p.id, p.value / 3_600_000])).toEqual([
      ["B", 4], ["C", 2], ["D", 8], ["G", 1.5],
    ]);
    expect(missing).toBe(4);
  });
});

describe("monthComparison", () => {
  it("compares the same days of both months", () => {
    const { current, previous, previousIsPartial } = monthComparison(EPISODES, TODAY, "2026-09-30");
    expect(current).toEqual({
      range: { from: "2026-12-01", to: "2026-12-21" }, episodes: 3, migraineDays: 2, headacheDays: 3,
    });
    // D ends on 1 November, E covers 10 to 12, F is on 20.
    expect(previous).toEqual({
      range: { from: "2026-11-01", to: "2026-11-21" }, episodes: 2, migraineDays: 2, headacheDays: 5,
    });
    expect(previousIsPartial).toBe(false);
  });

  it("leaves out what falls after the same day", () => {
    const late = [episode("x", ["2026-11-25"], ["2026-11-25"])];
    expect(monthComparison(late, TODAY, "2026-11-01").previous).toMatchObject({ episodes: 0 });
  });

  it("uses all of a shorter month, also across a year", () => {
    expect(monthComparison([], "2026-03-31", "2026-01-01").previous?.range).toEqual({
      from: "2026-02-01", to: "2026-02-28",
    });
    expect(monthComparison([], "2026-01-10", "2025-01-01").previous?.range).toEqual({
      from: "2025-12-01", to: "2025-12-10",
    });
  });

  it("has no figures from before the first record, and says when they are partial", () => {
    expect(monthComparison([], TODAY, null).previous).toBeNull();
    expect(monthComparison([], TODAY, "2026-11-22").previous).toBeNull();
    const partial = monthComparison([], TODAY, "2026-11-10");
    expect(partial.previous).not.toBeNull();
    expect(partial.previousIsPartial).toBe(true);
  });
});

it("names a few days of one month", () => {
  expect(formatDays(en, { from: "2026-12-01", to: "2026-12-21" })).toBe("1–21 Dec");
  expect(formatDays(en, { from: "2026-12-01", to: "2026-12-01" })).toBe("1 Dec");
});
