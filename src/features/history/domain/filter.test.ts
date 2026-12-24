import { describe, expect, it } from "vitest";
import { type Episode, newEpisode } from "../../episodes/domain/episode";
import { groupByMonth, loggedNames } from "./doses";
import {
  describeFilters, dosesByEpisode, filterEpisodes, type Filters, NO_FILTERS, searchIndex, sortEpisodes,
} from "./filter";
import { getText } from "@/lib/i18n";

const en = getText("en");

const episode = (id: string, startDate: string, more: Partial<Episode> = {}): Episode => ({
  ...newEpisode(new Date(`${startDate}T06:00:00Z`), "Asia/Kolkata"),
  status: "ended", endDate: startDate, endPrecision: "dateOnly", id, ...more,
});
const custom = [{ id: "c1", kind: "symptom" as const, label: "Ringing Ears", archived: true }];
const episodes = [
  episode("d", "2026-12-20", { painPeak: 8, notes: "After the Long drive\nto café" }),
  episode("c", "2026-12-10", { painPeak: 0, type: "headache", symptomIds: ["nausea", "c1"] }),
  episode("b", "2026-12-05", { painPeak: null, notes: "വെളിച്ചം സഹിക്കാൻ വയ്യ" }),
  episode("a", "2026-11-28", { painPeak: 4, endDate: "2026-12-02", type: "unsure" }),
];
const doses = [
  { episodeId: "d", medicationName: "Test Tablet" },
  { episodeId: "d", medicationName: "Another" },
  { episodeId: null, medicationName: "Loose dose" },
];
const linked = dosesByEpisode(doses);
const index = searchIndex(episodes, linked, custom);
const found = (change: Partial<Filters>) =>
  filterEpisodes(episodes, { ...NO_FILTERS, ...change }, index, linked).map((e) => e.id).join("");

describe("filters", () => {
  it("shows everything, in order, without any", () => expect(found({})).toBe("dcba"));
  it("keeps not recorded apart from no pain", () => {
    expect(found({ severity: "not_recorded" })).toBe("b");
    expect(found({ severity: "no_pain" })).toBe("c");
    expect(found({ severity: "mild" })).toBe("");
    expect(found({ severity: "moderate" })).toBe("a");
    expect(found({ severity: "severe" })).toBe("d");
  });
  it("includes an episode that reaches into the range", () => {
    expect(found({ from: "2026-12-01", to: "2026-12-05" })).toBe("ba");
    expect(found({ to: "2026-11-30" })).toBe("a");
    expect(found({ from: "2026-12-10" })).toBe("dc");
  });
  it("finds by status, linked medication and symptom", () => {
    const open = [episode("o", "2026-12-21", { status: "ongoing", endDate: null, endPrecision: null }), ...episodes];
    const by = (change: Partial<Filters>) =>
      filterEpisodes(open, { ...NO_FILTERS, ...change }, index, linked).map((e) => e.id).join("");
    expect(by({ status: "ongoing" })).toBe("o");
    expect(by({ status: "ended" })).toBe("dcba");
    expect(by({ medication: "Another" })).toBe("d");
    expect(by({ medication: "Loose dose" })).toBe("");
    expect(by({ symptom: "c1" })).toBe("c");
    expect(by({ symptom: "c1", status: "ongoing" })).toBe("");
  });
  it("combines all of them", () => {
    expect(found({ from: "2026-12-01", type: "migraine" })).toBe("db");
    expect(found({ from: "2026-12-01", type: "migraine", severity: "severe" })).toBe("d");
    expect(found({ from: "2026-12-01", type: "migraine", severity: "severe", search: "tablet" })).toBe("d");
    expect(found({ type: "headache", search: "tablet" })).toBe("");
  });
});

describe("search", () => {
  it("covers notes, symptoms, archived custom symptoms and linked medication", () => {
    expect(found({ search: "long drive" })).toBe("d");
    expect(found({ search: "nausea" })).toBe("c");
    expect(found({ search: "ringing" })).toBe("c");
    expect(found({ search: "another" })).toBe("d");
    expect(found({ search: "loose" })).toBe("");
  });
  it("ignores case, accents and spare spaces, and wants every word", () => {
    expect(found({ search: "  TABLET  Drive " })).toBe("d");
    expect(found({ search: "CAFE" })).toBe("d");
    expect(found({ search: "tablet nausea" })).toBe("");
    expect(found({ search: "   " })).toBe("dcba");
  });
  it("finds Malayalam, whichever way the keyboard writes a letter", () => {
    expect(found({ search: "വെളിച്ചം" })).toBe("b");
    expect(found({ search: "സഹിക്കാൻ" })).toBe("b");
    expect(found({ search: "സഹിക്കാന്\u200D" })).toBe("b");
    expect(found({ search: "ഛർദ്ദി" })).toBe("");
  });
});

it("describes the filters in use", () => {
  expect(describeFilters(en, NO_FILTERS)).toEqual([]);
  expect(
    describeFilters(
      en,
      { ...NO_FILTERS, from: "2026-12-01", severity: "no_pain", type: "unsure", search: " x ", symptom: "c1", status: "ongoing" },
      custom,
    ),
  ).toEqual([
    { filter: "type", words: "Not sure" },
    { filter: "status", words: "Ongoing" },
    { filter: "severity", words: "No pain (0)" },
    { filter: "symptom", words: "Ringing Ears" },
    { filter: "from", words: "From 1 December 2026" },
    { filter: "search", words: "“x”" },
  ]);
});

describe("sorting", () => {
  const hours = (id: string, day: string, length: number | null, painPeak: number | null) =>
    episode(id, day, {
      painPeak,
      ...(length === null
        ? { status: "ongoing", endDate: null, endPrecision: null }
        : { endAt: new Date(Date.parse(`${day}T06:00:00Z`) + length * 3_600_000), endPrecision: "exact" }),
    });
  const list = [
    hours("d", "2026-12-20", null, 0),
    hours("c", "2026-12-10", 2, null),
    hours("b", "2026-12-05", 9, 7),
    hours("a", "2026-11-28", 2, 7),
  ];
  const by = (sort: Parameters<typeof sortEpisodes>[1]) => sortEpisodes(list, sort).map((e) => e.id).join("");
  it("puts an ongoing or unmeasured episode last, and ties newest first", () => {
    expect(by("newest")).toBe("dcba");
    expect(by("oldest")).toBe("abcd");
    expect(by("longest")).toBe("bcad");
    // No pain is an answer, so it comes before not recorded.
    expect(by("severest")).toBe("badc");
  });
});

it("groups doses by month and lists the logged names once", () => {
  const taken = (takenDate: string, medicationName = "B") => ({ takenDate, medicationName });
  const list = [taken("2026-12-02"), taken("2026-11-30", "A"), taken("2026-12-01")];
  expect(groupByMonth(list).map((g) => [g.month, g.doses.length])).toEqual([["2026-12", 2], ["2026-11", 1]]);
  expect(loggedNames(list)).toEqual(["A", "B"]);
});
