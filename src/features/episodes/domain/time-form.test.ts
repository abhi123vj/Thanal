import { describe, expect, it } from "vitest";
import { ENDED_UNKNOWN, endedAt, endedOn, startedAt, startedOn, STILL_GOING } from "./episode";
import {
  emptyTimeForm, hasSameClock, PARTIAL_TIME, readTimeForm, sameTimes, type TimeForm, toTimeForm,
} from "./time-form";
import { getText } from "@/lib/i18n";

const { t } = getText("en");

const KOLKATA = "Asia/Kolkata";
const NEW_YORK = "America/New_York";
const NOW = new Date("2026-12-21T09:00:00Z"); // 14:30 in Kolkata

const form = (changes: Partial<TimeForm>): TimeForm => ({
  ...emptyTimeForm("2026-12-20"),
  ...changes,
});
const read = (changes: Partial<TimeForm>, zone = KOLKATA, now = NOW) =>
  readTimeForm(form(changes), zone, now);
const timesOf = (result: ReturnType<typeof readTimeForm>) => {
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.times;
};
/** The messages shown, in English. */
const errorsOf = (result: ReturnType<typeof readTimeForm>): Record<string, string> =>
  result.ok
    ? {}
    : Object.fromEntries(
        Object.entries(result.errors).map(([field, problem]) => [field, t(`problems.${problem}`)]),
      );

describe("reading the form", () => {
  it("records only the date when no time is given", () => {
    expect(timesOf(read({}))).toMatchObject({
      startPrecision: "dateOnly", startDate: "2026-12-20", ...ENDED_UNKNOWN,
    });
  });

  it("keeps precision, and both dates of a night", () => {
    const times = timesOf(read({
      startTime: "22:00", end: "time", endDate: "2026-12-21", endTime: "02:30", endApproximate: true,
    }));
    expect(times).toEqual({
      startAt: new Date("2026-12-20T16:30:00Z"), startPrecision: "exact", startDate: "2026-12-20",
      status: "ended",
      endAt: new Date("2026-12-20T21:00:00Z"), endPrecision: "approximate", endDate: "2026-12-21",
    });
  });

  it("explains an end that crossed midnight with the wrong day", () => {
    const errors = errorsOf(read({ startTime: "22:00", end: "time", endDate: "2026-12-20", endTime: "02:30" }));
    expect(errors.endTime).toContain("after midnight");
  });

  it("records an end with only a date", () => {
    expect(timesOf(read({ end: "date", endDate: "2026-12-21" }))).toMatchObject({
      endAt: null, endPrecision: "dateOnly", endDate: "2026-12-21",
    });
    expect(errorsOf(read({ end: "date", endDate: "2026-12-19" })).endDate).toContain("before");
  });

  it("allows an early end on the day of a start without a time", () => {
    expect(read({ end: "time", endDate: "2026-12-20", endTime: "06:00" }).ok).toBe(true);
  });

  it("asks for what is missing", () => {
    expect(errorsOf(read({ startDate: "", end: "time" }))).toEqual({
      startDate: "Choose the date it started.",
      endDate: "Choose the date it ended.",
      endTime: "Choose the time it ended.",
    });
    expect(errorsOf(read({ startTime: PARTIAL_TIME })).startTime).toContain("Complete");
    expect(errorsOf(read({ startDate: "0202-12-20" })).startDate).toBeDefined();
  });

  it("refuses the future in the episode's own zone", () => {
    expect(read({ startDate: "2026-12-21", startTime: "14:30" }).ok).toBe(true);
    expect(errorsOf(read({ startDate: "2026-12-21", startTime: "14:31" })).startTime).toContain("future");
    expect(errorsOf(read({ startDate: "2026-12-22" })).startDate).toContain("future");
    expect(errorsOf(read({ end: "time", endDate: "2026-12-21", endTime: "15:00" })).endTime).toContain("future");
    expect(errorsOf(read({ end: "date", endDate: "2026-12-22" })).endDate).toContain("future");
    // 22 December has begun in Kiritimati, but not in Kolkata.
    const later = new Date("2026-12-21T11:00:00Z");
    expect(read({ startDate: "2026-12-22" }, "Pacific/Kiritimati", later).ok).toBe(true);
    expect(read({ startDate: "2026-12-22" }, KOLKATA, later).ok).toBe(false);
  });
});

describe("longer than 72 hours", () => {
  const long = (changes: Partial<TimeForm>) => {
    const result = read(changes);
    return result.ok && result.isLong;
  };
  it("counts from the start to the end", () => {
    const start = { startDate: "2026-12-10", startTime: "10:00", end: "time" as const, endDate: "2026-12-13" };
    expect(long({ ...start, endTime: "10:00" })).toBe(false);
    expect(long({ ...start, endTime: "10:01" })).toBe(true);
  });
  it("uses days when a time is missing", () => {
    expect(long({ startDate: "2026-12-10", end: "date", endDate: "2026-12-13" })).toBe(false);
    expect(long({ startDate: "2026-12-10", end: "date", endDate: "2026-12-14" })).toBe(true);
    expect(long({ startDate: "2026-12-10" })).toBe(false);
  });
});

describe("daylight saving", () => {
  it("measures the real length of a night when clocks change", () => {
    const night = (startDate: string, endDate: string) => {
      const t = timesOf(read({ startDate, startTime: "23:00", end: "time", endDate, endTime: "05:00" }, NEW_YORK));
      return (t.endAt!.getTime() - t.startAt.getTime()) / 3_600_000;
    };
    expect(night("2026-03-07", "2026-03-08")).toBe(5);
    expect(night("2026-10-31", "2026-11-01")).toBe(7);
  });

  it("reads an end in a repeated hour as the second one when the first is too early", () => {
    const times = timesOf(read({
      startDate: "2026-11-01", startTime: "01:40", end: "time", endDate: "2026-11-01", endTime: "01:10",
    }, NEW_YORK));
    expect(times.endAt).toEqual(new Date("2026-11-01T06:10:00Z"));
  });

  it("does not move an instant the user did not change", () => {
    // 01:30 for the second time that night. Typed again, it would mean the first.
    const stored = { ...startedAt(new Date("2026-11-01T06:30:12Z"), NEW_YORK), ...STILL_GOING };
    const changed = { ...toTimeForm(stored, NEW_YORK), end: "unknown" as const };
    expect(timesOf(readTimeForm(changed, NEW_YORK, NOW, stored)).startAt).toEqual(stored.startAt);
  });
});

describe("editing stored times", () => {
  it.each([
    { ...startedAt(new Date("2026-12-20T16:30:41Z"), KOLKATA), ...STILL_GOING },
    { ...startedOn("2026-12-20", null, KOLKATA), ...ENDED_UNKNOWN },
    { ...startedOn("2026-12-20", null, KOLKATA), ...endedOn("2026-12-21", null, KOLKATA) },
    {
      ...startedAt(new Date("2026-12-20T16:30:41Z"), KOLKATA, "approximate"),
      ...endedAt(new Date("2026-12-20T21:00:09Z"), KOLKATA, "approximate"),
    },
  ])("changes nothing when nothing was edited", (stored) => {
    const result = readTimeForm(toTimeForm(stored, KOLKATA), KOLKATA, NOW, stored);
    expect(sameTimes(timesOf(result), stored)).toBe(true);
  });

  it("accepts an end in the same minute as a start with seconds", () => {
    const stored = { ...startedAt(new Date("2026-12-20T16:30:41Z"), KOLKATA), ...STILL_GOING };
    const ended = { ...toTimeForm(stored, KOLKATA), end: "time" as const, endDate: "2026-12-20", endTime: "22:00" };
    expect(timesOf(readTimeForm(ended, KOLKATA, NOW, stored)).endAt).toEqual(stored.startAt);
  });
});

it("compares zones by their clocks", () => {
  expect(hasSameClock("Asia/Kolkata", "Asia/Calcutta", NOW)).toBe(true);
  expect(hasSameClock("Europe/London", "UTC", NOW)).toBe(false);
  expect(hasSameClock("Asia/Kolkata", "UTC", NOW)).toBe(false);
});
