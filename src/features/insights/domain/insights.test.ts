import { describe, expect, it } from "vitest";
import { getText } from "@/lib/i18n";
import { startedOn } from "../../episodes/domain/episode";
import { breakdown, medicationMonths, sidesOf } from "./breakdown";
import { compare, percentOf } from "./comparison";
import { dose, DOSES, episode, EPISODES, TODAY } from "./fixtures";
import { insightsFor } from "./insights";
import { patternsIn } from "./patterns";
import { comparisonRange, lengthOf } from "./ranges";
import { durationSpread, severitySpread } from "./spread";
import { changeText, leftOutText, patternText } from "./words";

const en = getText("en");
const range = { from: "2026-10-01", to: TODAY };
const HOUR = 3_600_000;
const source = (episodes = EPISODES, doses = DOSES) => ({ episodes, doses, checkIns: [] });

describe("comparison periods", () => {
  it("takes the same days of the months before", () => {
    expect(comparisonRange(range, 3)).toEqual({ from: "2026-07-01", to: "2026-09-21" });
    expect(comparisonRange({ from: "2026-12-01", to: TODAY }, 1)).toEqual({
      from: "2026-11-01", to: "2026-11-21",
    });
    // A shorter month is used whole, also across a year.
    expect(comparisonRange({ from: "2026-03-01", to: "2026-03-31" }, 1)).toEqual({
      from: "2026-02-01", to: "2026-02-28",
    });
    expect(comparisonRange({ from: "2026-01-01", to: "2026-01-10" }, 1)).toEqual({
      from: "2025-12-01", to: "2025-12-10",
    });
  });
  it("takes the same number of days just before own dates", () => {
    const own = { from: "2026-11-10", to: "2026-11-12" };
    expect(comparisonRange(own, null)).toEqual({ from: "2026-11-07", to: "2026-11-09" });
    expect(lengthOf(comparisonRange(own, null))).toBe(lengthOf(own));
  });
});

describe("compare", () => {
  it("gives both figures and the difference, and nothing for what was not recorded", () => {
    const c = compare(source(), { from: "2026-12-01", to: TODAY }, 1, "2026-09-30");
    expect(c.status).toBe("ready");
    const by = Object.fromEntries(c.changes.map((x) => [x.measure, x]));
    expect(by.migraineDays).toMatchObject({ now: 2, then: 2, difference: 0 });
    expect(by.headacheDays).toMatchObject({ now: 3, then: 5, difference: -2, percent: null });
    expect(by.episodes).toMatchObject({ now: 3, then: 2, difference: 1 });
    // One severity in December is too few for an average; no dose in November is not 0 days.
    expect(by.averageSeverity).toMatchObject({ now: null, difference: null });
    expect(by.medicationDays).toMatchObject({ now: 1, then: null, difference: null });
    expect(changeText(en, by.headacheDays!)).toBe("2 fewer");
    expect(changeText(en, by.migraineDays!)).toBe("No change");
  });
  it("shows no difference when recording began during the earlier period", () => {
    // Own dates: the 82 days before, from 11 July. The first record is A, on 30 September.
    const c = compare(source(), range, null, "2026-09-30");
    expect(c.previous).toEqual({ from: "2026-07-11", to: "2026-09-30" });
    expect(c.status).toBe("partial");
    expect(c.changes.every((x) => x.difference === null)).toBe(true);
    expect(c.changes.find((x) => x.measure === "migraineDays")).toMatchObject({ then: 1 });
  });
  it("has nothing to compare when the earlier period has no records", () => {
    const c = compare(source(), { from: "2026-10-01", to: "2026-10-21" }, 1, "2026-09-30");
    expect(c.status).toBe("none");
    expect(c.changes.every((x) => x.then === null && x.difference === null)).toBe(true);
    expect(compare(source([], []), range, 3, null).status).toBe("none");
  });
  it("gives a percentage only from 10 up", () => {
    const many = (prefix: string, date: string, count: number) =>
      Array.from({ length: count }, (_, i) => episode(`${prefix}${i}`, [date, "10:00"], "unknown"));
    const list = [...many("a", "2026-11-05", 10), ...many("b", "2026-12-05", 8)];
    const episodes = compare(source(list, []), { from: "2026-12-01", to: TODAY }, 1, "2026-11-01")
      .changes.find((x) => x.measure === "episodes")!;
    expect(episodes).toMatchObject({ now: 8, then: 10, difference: -2, percent: -20 });
    expect(changeText(en, episodes)).toBe("2 fewer (−20%)");
    expect(percentOf(3, 9)).toBeNull();
    expect(percentOf(5, 12)).toBe(42);
  });
});

describe("severity", () => {
  const s = severitySpread(EPISODES, range);
  it("counts each episode once by its worst pain, 0 apart from not recorded", () => {
    expect(s).toMatchObject({ episodes: 8, count: 4, average: 4.75, max: 8 });
    expect(s.scores).toHaveLength(11);
    expect(s.scores[0]).toEqual({ score: 0, migraine: 0, other: 1 });
    expect(s.scores[6]).toEqual({ score: 6, migraine: 1, other: 0 });
    expect(s.scores.reduce((n, x) => n + x.migraine + x.other, 0)).toBe(4);
  });
  it("averages by type and by month only from 3 values", () => {
    expect(s.types.migraine.count).toBe(3);
    expect(s.types.migraine.average).toBeCloseTo(19 / 3);
    expect(s.types.other).toEqual({ count: 1, average: null });
    expect(s.months).toEqual([
      { month: "2026-10", episodes: 3, count: 3, average: 14 / 3, max: 8 },
      { month: "2026-11", episodes: 2, count: 0, average: null, max: null },
      { month: "2026-12", episodes: 3, count: 1, average: null, max: 5 },
    ]);
  });
});

describe("duration", () => {
  const d = durationSpread(EPISODES, range);
  it("uses only known times, and says why the rest are left out", () => {
    // B 4 h, C 2 h, D 8 h, G 1.5 h
    expect(d).toMatchObject({ episodes: 8, count: 4, medianMs: 3 * HOUR });
    expect(d.averageMs).toBe(3.875 * HOUR);
    expect(d.longest).toEqual({ ms: 8 * HOUR, date: "2026-10-31" });
    // H is ongoing, F ended at an unknown time, E and I have a date without a time.
    expect(d.leftOut).toEqual({ ongoing: 1, endUnknown: 1, dateOnly: 2 });
    expect(leftOutText(en, d)).toBe(
      "4 episodes are left out: 1 still ongoing, 1 with no known end, 2 with a date but no time. An ongoing episode has no length until it ends.",
    );
  });
  it("puts a length on a boundary in the longer group", () => {
    expect(d.bands).toEqual([
      { id: "under1", migraine: 0, other: 0 },
      { id: "from1", migraine: 0, other: 2 },
      { id: "from4", migraine: 2, other: 0 },
      { id: "from12", migraine: 0, other: 0 },
      { id: "from24", migraine: 0, other: 0 },
    ]);
  });
  it("has no median below 3", () => {
    const two = durationSpread(EPISODES, { from: "2026-10-05", to: "2026-10-05" });
    expect(two).toMatchObject({ count: 2, medianMs: null, averageMs: null });
  });
});

describe("breakdowns", () => {
  const list = [
    episode("1", ["2026-12-01", "10:00"], "unknown", { symptomIds: ["nausea"], painLocationIds: ["temple_left", "forehead"] }),
    episode("2", ["2026-12-02", "10:00"], "unknown", { type: "headache", symptomIds: ["nausea", "fatigue"], painLocationIds: ["whole_head"] }),
    episode("3", ["2026-12-03", "10:00"], "unknown", { painLocationIds: ["eye_right"] }),
    episode("4", ["2026-12-04", "10:00"], "unknown", { painLocationIds: ["neck"] }),
    episode("5", ["2026-12-05", "10:00"], "unknown"),
  ];
  const december = { from: "2026-12-01", to: TODAY };
  it("counts over episodes with an answer, by type and by month", () => {
    const b = breakdown(list, december, (e) => e.symptomIds);
    expect(b.all).toEqual({ answered: 2, items: [{ id: "nausea", count: 2 }, { id: "fatigue", count: 1 }] });
    expect(b.migraine).toEqual({ answered: 1, items: [{ id: "nausea", count: 1 }] });
    expect(b.other.answered).toBe(1);
    expect(b.months).toHaveLength(1);
  });
  it("sorts each episode by side, with the whole head as both", () => {
    expect(sidesOf(list, december)).toEqual({ left: 1, right: 1, both: 1, middle: 1 });
  });
  it("leaves out months without a dose", () => {
    expect(medicationMonths(DOSES, range)).toEqual([
      { month: "2026-10", doses: 4, days: 2 },
      { month: "2026-12", doses: 1, days: 1 },
    ]);
    // Three doses on one day are three doses, and one day.
    const same = [1, 2, 3].map((i) => dose(String(i), ["2026-12-05", `0${i}:00`]));
    expect(medicationMonths(same, range)).toEqual([{ month: "2026-12", doses: 3, days: 1 }]);
  });
});

describe("the example in the brief", () => {
  // 30 episodes on two days; 9 with severity, 28 with times, 3 with a place, 1 with symptoms.
  const list = Array.from({ length: 30 }, (_, i) => {
    const day = i < 15 ? "2026-12-20" : "2026-12-21";
    const hour = String(i % 15).padStart(2, "0");
    return episode(
      `e${i}`,
      [day, `${hour}:00`],
      i >= 28 ? "ongoing" : [day, `${hour}:30`],
      {
        painPeak: i < 9 ? 5 : null,
        painLocationIds: i < 3 ? ["forehead"] : [],
        symptomIds: i === 0 ? ["nausea"] : [],
      },
    );
  });
  const found = insightsFor(source(list, []), { from: "2026-12-01", to: TODAY }, 1, TODAY);
  it("counts days once and episodes each time", () => {
    expect(found.stats).toMatchObject({ episodes: 30, migraineDays: 2, headacheDays: 2 });
  });
  it("gives every figure its own denominator", () => {
    expect(found.severity).toMatchObject({ count: 9, episodes: 30, average: 5 });
    expect(found.duration).toMatchObject({ count: 28, leftOut: { ongoing: 2, endUnknown: 0, dateOnly: 0 } });
    expect(found.locations.all.answered).toBe(3);
    expect(found.symptoms.all.answered).toBe(1);
  });
  it("calls only what is well supported a pattern", () => {
    expect(found.patterns.map((p) => p.kind)).toEqual(["severity", "duration"]);
    expect(patternText(en, found.patterns[0]!, [])).toBe(
      "Most episodes with a severity were moderate, 4 to 6: 9 of 9.",
    );
  });
  it("starts the month at the first record", () => {
    expect(found.months).toMatchObject([{ coverage: "soFar", since: "2026-12-20" }]);
  });
});

describe("patterns", () => {
  const month = (m: string, days: number) => ({
    month: m, since: null, coverage: "full" as const, episodes: days, migraineDays: days, headacheDays: days,
  });
  const nothing = {
    severity: severitySpread([], range),
    duration: durationSpread([], range),
    symptoms: breakdown([], range, (e) => e.symptomIds),
    locations: breakdown([], range, (e) => e.painLocationIds),
  };
  it("compares the two latest whole months, if they differ by 2 days or more", () => {
    const [p] = patternsIn({ ...nothing, months: [month("2026-10", 3), month("2026-11", 6)] });
    expect(p && patternText(en, p, [])).toBe(
      "You recorded more migraine days in November 2026 (6) than in October 2026 (3).",
    );
    expect(patternsIn({ ...nothing, months: [month("2026-10", 3), month("2026-11", 4)] })).toEqual([]);
    const notOver = { ...month("2026-12", 9), coverage: "soFar" as const };
    expect(patternsIn({ ...nothing, months: [month("2026-11", 1), notOver] })).toEqual([]);
  });
  it("names no leader when two are level, or with too few answers", () => {
    const tie = [1, 2, 3, 4, 5, 6].map((i) =>
      episode(String(i), [`2026-12-0${i}`, "10:00"], "unknown", { symptomIds: [i % 2 ? "nausea" : "fatigue"] }),
    );
    expect(patternsIn({ ...nothing, months: [], symptoms: breakdown(tie, range, (e) => e.symptomIds) })).toEqual([]);
  });
});

it("groups by the date where the episode happened, not the device's zone", () => {
  // 23:30 on 31 December in New York is 1 January in India, but it was 31 December there.
  const late = {
    ...episode("ny", ["2026-12-31"], "unknown"),
    ...startedOn("2026-12-31", "23:30", "America/New_York"),
    timeZone: "America/New_York",
  };
  const found = insightsFor(source([late], []), { from: "2026-12-01", to: "2027-01-05" }, null, "2027-01-05");
  expect(found.months.map((m) => [m.month, m.episodes])).toEqual([["2026-12", 1], ["2027-01", null]]);
});
