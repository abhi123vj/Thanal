import { expect, it } from "vitest";
import { episodeFacts, medicationFacts, startDayNote } from "./facts";
import { DOSES, dose, EPISODES, episode, TODAY } from "./fixtures";
import { episodeStats, medicationStats } from "./stats";
import { getText } from "@/lib/i18n";

const en = getText("en");

const range = { from: "2026-10-01", to: TODAY };

it("states each figure with its basis", () => {
  expect(episodeFacts(en, episodeStats(EPISODES, range))).toEqual([
    { name: "Migraine days", value: "7", basis: "at least: 2 episodes have no end recorded, so only the first day is counted" },
    { name: "Headache days (including migraine)", value: "11", basis: "at least: 2 episodes have no end recorded, so only the first day is counted" },
    { name: "Episodes", value: "8", basis: "plus 1 that started before this range and adds to its days" },
    { name: "Average severity", value: "4.8", basis: "out of 10, from 4 of 8 episodes" },
    { name: "Highest severity", value: "8", basis: "out of 10, from 4 of 8 episodes" },
    { name: "Average duration", value: "3 h 53 min", basis: "from 4 of 8 episodes" },
  ]);
  expect(medicationFacts(en, medicationStats(DOSES, range))).toEqual([
    { name: "Days with medication for attacks", value: "3", basis: null },
    { name: "Doses for attacks", value: "5", basis: null },
  ]);
});

it("never adds a daily preventive to medication for attacks", () => {
  const daily = Array.from({ length: 20 }, (_, i) =>
    dose(`p${i}`, [`2026-12-${String(i + 1).padStart(2, "0")}`, "08:00"], {
      medicationName: "Propranolol", category: "preventive",
    }),
  );
  expect(medicationFacts(en, medicationStats([...DOSES, ...daily], range))).toEqual([
    { name: "Days with medication for attacks", value: "3", basis: null },
    { name: "Doses for attacks", value: "5", basis: null },
    { name: "Preventive doses logged", value: "20 doses on 20 days", basis: null },
  ]);
  expect(medicationFacts(en, medicationStats([], range))[0]?.basis).toContain("does not mean none was taken");
});

it("says what is missing instead of a figure", () => {
  const facts = episodeFacts(
      en,
    episodeStats([episode("1", ["2026-12-01"], "ongoing", { painPeak: 0 })], range),
  );
  expect(facts.slice(3)).toEqual([
    { name: "Average severity", value: null, basis: "Needs 3 episodes with severity recorded. 1 so far." },
    { name: "Highest severity", value: "0", basis: "out of 10, from 1 of 1 episode" },
    {
      name: "Average duration", value: null,
      basis: "Needs 3 episodes with start and end times recorded. None so far.",
    },
  ]);
  expect(episodeFacts(en, episodeStats([], range))[4]).toEqual({
    name: "Highest severity", value: null, basis: "No severity recorded",
  });
});

it("explains open episodes, and how many there are", () => {
  expect(startDayNote(en, { startDayOnly: 0, openFromBefore: 0 })).toBe(
    "An episode that is ongoing, or whose end date is not known, counts for its start day only.",
  );
  expect(startDayNote(en, { startDayOnly: 1, openFromBefore: 0 })).toContain("That applies to 1 episode here, so");
  expect(startDayNote(en, { startDayOnly: 2, openFromBefore: 0 })).toContain("2 episodes here");
  expect(startDayNote(en, { startDayOnly: 0, openFromBefore: 1 })).toContain(
    "1 episode from before this range is still open",
  );
});
