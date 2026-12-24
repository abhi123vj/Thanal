import { describe, expect, it } from "vitest";
import {
  buildMonth, episodesOn, hasOpenEpisode, hasSpreadSeverity, lastCalendarDay, severityLevel,
} from "./calendar";
import { moveDay } from "@/lib/dates";
import { getText } from "@/lib/i18n";

const en = getText("en");

type Input = Parameters<typeof buildMonth>[2][number];
const episode = (startDate: string, endDate: string | null = startDate, more: Partial<Input> = {}): Input => ({
  type: "migraine", status: "ended", startDate, endDate, painPeak: null, ...more,
});
const ongoing = (startDate: string) => episode(startDate, null, { status: "ongoing" });
const TODAY = "2026-12-21";
const month = (episodes: Input[], doses: { takenDate: string }[] = [], m = "2026-12") =>
  new Map(
    buildMonth(en, m, episodes, doses, TODAY).flat().flatMap((d) => (d ? [[d.date, d] as const] : [])),
  );
const marked = (days: ReturnType<typeof month>) =>
  [...days.values()].filter((d) => d.mark).map((d) => d.date.slice(8));

describe("buildMonth", () => {
  it("lays out weeks from Monday, with every day once", () => {
    const weeks = buildMonth(en, "2026-12", [], [], TODAY);
    // 1 December 2026 is a Tuesday.
    expect(weeks[0]?.map((d) => d?.date ?? null).slice(0, 2)).toEqual([null, "2026-12-01"]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(buildMonth(en, "2027-02", [], [], TODAY)).toHaveLength(4);
  });
  it("marks an episode that began in the previous month on this month's days only", () => {
    expect(marked(month([episode("2026-11-29", "2026-12-02")]))).toEqual(["01", "02"]);
  });
  it("marks an open episode on its start day only", () => {
    expect(marked(month([ongoing("2026-12-18"), episode("2026-12-10", null)]))).toEqual(["10", "18"]);
    expect(marked(month([ongoing("2026-11-30")]))).toEqual([]);
  });
  it("counts several on a day, and migraine decides the mark", () => {
    const days = month([episode("2026-12-20"), episode("2026-12-19", "2026-12-20", { type: "unsure" })]);
    expect(days.get("2026-12-20")).toMatchObject({
      mark: "migraine", kind: "both", episodeCount: 2, migraineCount: 1,
      label: "20 December, migraine and other headache, 2 episodes, 1 migraine, 1 other",
    });
    expect(days.get("2026-12-19")).toMatchObject({
      mark: "headache", kind: "headache", episodeCount: 1, label: "19 December, other headache, 1 episode",
    });
  });
  it("says what a day holds, and never calls a day with a dose empty", () => {
    const days = month([episode("2026-12-20"), episode("2026-12-20")], [{ takenDate: "2026-12-19" }]);
    expect(days.get("2026-12-20")?.label).toBe("20 December, migraine, 2 episodes");
    expect(days.get("2026-12-21")?.label).toBe("21 December, nothing recorded");
    expect(days.get("2026-12-19")?.label).toBe("19 December, no episodes, 1 dose");
  });
  it("takes the highest recorded severity of a day's episodes, and keeps 0 apart from not recorded", () => {
    const days = month([
      episode("2026-11-29", "2026-12-02", { painPeak: 4 }),
      episode("2026-12-02", "2026-12-02", { painPeak: 8 }),
      episode("2026-12-02"),
      episode("2026-12-10", "2026-12-10", { painPeak: 0 }),
      episode("2026-12-12"),
    ]);
    expect(days.get("2026-12-01")?.severity).toBe(4);
    expect(days.get("2026-12-02")).toMatchObject({
      severity: 8, label: "2 December, migraine, 3 episodes, highest severity 8",
    });
    expect(days.get("2026-12-10")).toMatchObject({
      severity: 0, label: "10 December, migraine, 1 episode, no pain",
    });
    expect(days.get("2026-12-12")).toMatchObject({
      severity: null, label: "12 December, migraine, 1 episode",
    });
    expect([0, 1, 3, 4, 6, 7, 10].map(severityLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it("gives each day its own part of an episode, in the episode's zone, and shared hours once", () => {
    const timed = (start: string, end: string, days: [string, string], more: Partial<Input> = {}) =>
      episode(days[0], days[1], {
        startAt: new Date(start), endAt: new Date(end), startPrecision: "exact", endPrecision: "exact",
        timeZone: "Asia/Kolkata", ...more,
      });
    // 22:00 on the 5th to 02:30 on the 6th in India.
    const night = timed("2026-12-05T16:30:00Z", "2026-12-05T21:00:00Z", ["2026-12-05", "2026-12-06"]);
    const overlapping = timed("2026-12-05T17:30:00Z", "2026-12-05T18:00:00Z", ["2026-12-05", "2026-12-05"]);
    const days = month([night, overlapping, ongoing("2026-12-08")]);
    expect(days.get("2026-12-05")?.recordedMs).toBe(2 * 3_600_000);
    expect(days.get("2026-12-06")).toMatchObject({
      recordedMs: 2.5 * 3_600_000, label: "6 December, migraine, 1 episode, 2 h 30 min recorded",
    });
    expect(days.get("2026-12-08")?.recordedMs).toBeNull();
    expect(month([{ ...night, endPrecision: "dateOnly" }]).get("2026-12-06")?.recordedMs).toBeNull();
  });
  it("lays out a leap February, and a month of six weeks", () => {
    expect(buildMonth(en, "2028-02", [], [], TODAY).flat().filter(Boolean)).toHaveLength(29);
    expect(buildMonth(en, "2026-02", [], [], TODAY).flat().filter(Boolean)).toHaveLength(28);
    // 1 August 2027 is a Sunday.
    expect(buildMonth(en, "2027-08", [], [], TODAY)).toHaveLength(6);
  });
  it("does not offer future days", () => {
    const days = month([]);
    expect(days.get(TODAY)?.selectable).toBe(true);
    expect(days.get("2026-12-22")?.selectable).toBe(false);
  });
});

it("lists an episode on each day it touches", () => {
  const long = episode("2026-11-30", "2026-12-02");
  expect(episodesOn([long, ongoing("2026-11-30")], "2026-12-01")).toEqual([long]);
});

it("reaches a record dated ahead of today by another time zone", () => {
  expect(lastCalendarDay(TODAY, [episode("2026-12-01")], [])).toBe(TODAY);
  expect(lastCalendarDay(TODAY, [ongoing("2026-12-22")], [])).toBe("2026-12-22");
  expect(lastCalendarDay(TODAY, [], [{ takenDate: "2026-12-22" }])).toBe("2026-12-22");
});

it("explains open episodes only where they matter", () => {
  expect(hasOpenEpisode([episode("2026-12-10")], "2026-12")).toBe(false);
  expect(hasOpenEpisode([episode("2026-12-10", null)], "2026-12")).toBe(true);
  expect(hasOpenEpisode([episode("2026-11-10", null)], "2026-12")).toBe(false);
  expect(hasOpenEpisode([ongoing("2026-11-10")], "2026-12")).toBe(true);
});

it("explains one severity over several days only where it shows", () => {
  const long = episode("2026-11-30", "2026-12-02", { painPeak: 5 });
  expect(hasSpreadSeverity([long], "2026-12")).toBe(true);
  expect(hasSpreadSeverity([long], "2027-01")).toBe(false);
  expect(hasSpreadSeverity([episode("2026-12-02", "2026-12-02", { painPeak: 5 })], "2026-12")).toBe(false);
  expect(hasSpreadSeverity([episode("2026-12-02", "2026-12-04")], "2026-12")).toBe(false);
});

it("moves by day, week, week end and month, and stops at the last day", () => {
  const move = (date: string, key: string) => moveDay(date, key, TODAY);
  expect(move("2026-12-01", "ArrowLeft")).toBe("2026-11-30");
  expect(move("2026-12-10", "ArrowDown")).toBe("2026-12-17");
  expect(move("2026-12-03", "ArrowUp")).toBe("2026-11-26");
  expect(move("2026-12-03", "Home")).toBe("2026-12-01");
  expect(move("2026-12-10", "End")).toBe("2026-12-13");
  expect(move("2026-10-31", "PageDown")).toBe("2026-11-30");
  expect(move("2026-03-31", "PageUp")).toBe("2026-02-28");
  expect(move("2026-12-20", "ArrowDown")).toBe(TODAY);
  expect(move("2026-12-20", "Enter")).toBeNull();
});
