import { describe, expect, it } from "vitest";
import { type Episode, newEpisode } from "../../episodes/domain/episode";
import { groupByMonth, loggedNames } from "./doses";
import { describeFilters, filterEpisodes, type Filters, NO_FILTERS, searchIndex } from "./filter";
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
const index = searchIndex(episodes, doses, custom);
const found = (change: Partial<Filters>) =>
  filterEpisodes(episodes, { ...NO_FILTERS, ...change }, index).map((e) => e.id).join("");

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
    describeFilters(en, { from: "2026-12-01", to: null, severity: "no_pain", type: "unsure", search: " x " }),
  ).toEqual(["Not sure", "No pain (0)", "From 1 December 2026", "“x”"]);
});

it("groups doses by month and lists the logged names once", () => {
  const taken = (takenDate: string, medicationName = "B") => ({ takenDate, medicationName });
  const list = [taken("2026-12-02"), taken("2026-11-30", "A"), taken("2026-12-01")];
  expect(groupByMonth(list).map((g) => [g.month, g.doses.length])).toEqual([["2026-12", 2], ["2026-11", 1]]);
  expect(loggedNames(list)).toEqual(["A", "B"]);
});
