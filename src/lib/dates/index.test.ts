import { describe, expect, it } from "vitest";
import {
  addDays, addMonths, daysBetween, eachDay, eachMonth, endOfMonth, formatDate,
  formatDuration, isLocalDate, isTimeZone, localDateOf, localTimeOf, toInstant,
  weekdayOf,
} from ".";

describe("instants and local dates", () => {
  it("puts an instant on the right side of midnight in each zone", () => {
    const instant = new Date("2026-12-20T21:00:00Z");
    expect(localDateOf(instant, "Asia/Kolkata")).toBe("2026-12-21");
    expect(localTimeOf(instant, "Asia/Kolkata")).toBe("02:30");
    expect(localDateOf(instant, "America/New_York")).toBe("2026-12-20");
  });

  it("writes midnight as 00:00", () => {
    expect(localTimeOf(new Date("2026-06-01T00:00:00Z"), "UTC")).toBe("00:00");
  });

  it.each([
    ["Asia/Kolkata", "2026-12-20", "22:00", "2026-12-20T16:30:00.000Z"],
    ["Europe/London", "2026-07-01", "00:15", "2026-06-30T23:15:00.000Z"],
    ["Pacific/Kiritimati", "2026-01-01", "00:00", "2025-12-31T10:00:00.000Z"],
    ["Pacific/Pago_Pago", "2026-01-01", "23:59", "2026-01-02T10:59:00.000Z"],
  ])("round-trips %s", (zone, date, time, iso) => {
    const instant = toInstant(date, time, zone);
    expect(instant.toISOString()).toBe(iso);
    expect([localDateOf(instant, zone), localTimeOf(instant, zone)]).toEqual([date, time]);
  });

  it("moves a skipped time on by the gap", () => {
    // New York, 8 March 2026: 02:00 becomes 03:00.
    expect(toInstant("2026-03-08", "02:30", "America/New_York").toISOString())
      .toBe("2026-03-08T07:30:00.000Z");
    expect(toInstant("2026-03-08", "03:30", "America/New_York").toISOString())
      .toBe("2026-03-08T07:30:00.000Z");
  });

  it("takes the first of a repeated time", () => {
    // New York, 1 November 2026: 02:00 becomes 01:00.
    expect(toInstant("2026-11-01", "01:30", "America/New_York").toISOString())
      .toBe("2026-11-01T05:30:00.000Z");
    expect(toInstant("2026-11-01", "02:30", "America/New_York").toISOString())
      .toBe("2026-11-01T07:30:00.000Z");
  });
});

describe("calendar arithmetic", () => {
  it("handles leap days and month ends", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(endOfMonth("2028-02")).toBe("2028-02-29");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });
  it("includes both ends", () => {
    expect(eachDay("2026-02-27", "2026-03-01")).toHaveLength(3);
    expect(eachDay("2026-02-02", "2026-02-01")).toEqual([]);
    expect(eachMonth("2025-11", "2026-01")).toEqual(["2025-11", "2025-12", "2026-01"]);
  });
  it("starts the week on Monday", () => {
    expect(weekdayOf("2026-12-21")).toBe(0);
    expect(weekdayOf("2026-12-20")).toBe(6);
  });
  it("refuses days that do not exist", () => {
    expect(isLocalDate("2026-02-29")).toBe(false);
    expect(isLocalDate("2028-02-29")).toBe(true);
    expect(isLocalDate("2026-2-1")).toBe(false);
    expect(isTimeZone("Asia/Kolkata")).toBe(true);
    expect(isTimeZone("Nowhere/Here")).toBe(false);
  });
});

it("formats for people", () => {
  expect(formatDate("2026-12-20")).toBe("20 December 2026");
  expect(formatDuration(45 * 60_000)).toBe("45 min");
  expect(formatDuration(4.5 * 3_600_000)).toBe("4 h 30 min");
  expect(formatDuration(24 * 3_600_000)).toBe("1 day");
  expect(formatDuration(74 * 3_600_000)).toBe("3 days 2 h");
  expect(formatDuration(0)).toBe("0 min");
});
