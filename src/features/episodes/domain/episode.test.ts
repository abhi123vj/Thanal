import { describe, expect, it } from "vitest";
import { countDays, touchesRange } from "./days";
import {
  durationOf, ENDED_UNKNOWN, endedAt, endedOn, type EpisodeFields,
  episodeFieldsSchema, newEpisode, startedOn,
} from "./episode";

const zone = "Asia/Kolkata";
const base = newEpisode(new Date("2026-12-20T16:30:00Z"), zone);
const errors = (change: Partial<EpisodeFields>) =>
  episodeFieldsSchema.safeParse({ ...base, ...change }).error?.issues.map((i) => i.path[0]) ?? [];

describe("validation", () => {
  it("accepts what one tap saves, with nothing assumed", () => {
    expect(errors({})).toEqual([]);
    expect(base).toMatchObject({ type: "migraine", status: "ongoing", painPeak: null, symptomIds: [] });
  });
  it("accepts every way of ending", () => {
    expect(errors(ENDED_UNKNOWN)).toEqual([]);
    expect(errors(endedAt(new Date("2026-12-20T21:00:00Z"), zone))).toEqual([]);
    expect(errors(endedOn("2026-12-20", null, zone))).toEqual([]);
  });
  it("accepts a date-only start with an end that morning", () => {
    expect(errors({ ...startedOn("2026-12-20", null, zone), ...endedOn("2026-12-20", "08:00", zone) })).toEqual([]);
  });
  it("refuses an end before the start, beside the end field", () => {
    expect(errors(endedOn("2026-12-19", null, zone))).toEqual(["endAt"]);
    expect(errors(endedOn("2026-12-20", "21:59", zone))).toEqual(["endAt"]);
  });
  it("refuses an ongoing episode with an end, and dates that do not match", () => {
    expect(errors({ endDate: "2026-12-21" })).toEqual(["endAt"]);
    expect(errors({ startDate: "2026-12-21" })).toEqual(["startAt"]);
  });
  it("keeps zero apart from not recorded", () => {
    expect(errors({ painPeak: 0 })).toEqual([]);
    expect(errors({ painPeak: 11 })).toEqual(["painPeak"]);
  });
});

it("knows a duration only when both times are known", () => {
  expect(durationOf({ ...base, ...endedOn("2026-12-21", "02:30", zone) })).toBe(4.5 * 3_600_000);
  expect(durationOf({ ...base, ...endedOn("2026-12-21", null, zone) })).toBeNull();
  expect(durationOf({ ...base, ...ENDED_UNKNOWN })).toBeNull();
  expect(durationOf(base)).toBeNull();
});

describe("day counting (D-06)", () => {
  const on = (type: EpisodeFields["type"], startDate: string, endDate: string | null, status: EpisodeFields["status"] = "ended") =>
    ({ type, status, startDate, endDate });
  it("counts each day touched, once, with migraine inside headache", () => {
    const { migraine, headache } = countDays(
      [
        on("migraine", "2026-12-20", "2026-12-21"),
        on("headache", "2026-12-21", "2026-12-22"),
        on("unsure", "2026-12-25", "2026-12-25"),
      ],
      "2026-12-01", "2026-12-31",
    );
    expect([...migraine]).toEqual(["2026-12-20", "2026-12-21"]);
    expect([...headache].sort()).toEqual(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-25"]);
  });
  it("clips to the range, including one begun the month before", () => {
    const e = on("migraine", "2026-11-29", "2026-12-02");
    expect(countDays([e], "2026-12-01", "2026-12-31").migraine.size).toBe(2);
    expect(touchesRange(e, "2026-12-01", "2026-12-31")).toBe(true);
    expect(touchesRange(e, "2026-12-03", "2026-12-31")).toBe(false);
  });
  it("counts only the start day when the end is unknown or still to come", () => {
    const days = countDays(
      [on("migraine", "2026-12-01", null, "ongoing"), on("migraine", "2026-12-05", null)],
      "2026-12-01", "2026-12-31",
    );
    expect(days.migraine.size).toBe(2);
  });
});
