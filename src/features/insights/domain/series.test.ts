import { describe, expect, it } from "vitest";
import { durationOf } from "../../episodes/domain/episode";
import { EPISODES, TODAY } from "./fixtures";
import { formatDays } from "./ranges";
import { episodeSeries } from "./stats";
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

it("names a few days of one month", () => {
  expect(formatDays(en, { from: "2026-12-01", to: "2026-12-21" })).toBe("1–21 Dec");
  expect(formatDays(en, { from: "2026-12-01", to: "2026-12-01" })).toBe("1 Dec");
});
