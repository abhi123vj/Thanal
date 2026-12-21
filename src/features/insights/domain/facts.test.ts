import { expect, it } from "vitest";
import { episodeFacts, medicationFacts, startDayNote } from "./facts";
import { DOSES, EPISODES, episode, TODAY } from "./fixtures";
import { episodeStats, medicationStats } from "./stats";
import { getText } from "@/lib/i18n";

const en = getText("en");

const range = { from: "2026-10-01", to: TODAY };

it("states each figure with its basis", () => {
  expect(episodeFacts(en, episodeStats(EPISODES, range))).toEqual([
    { name: "Migraine days", value: "7", basis: null },
    { name: "Headache days (including migraine)", value: "11", basis: null },
    { name: "Episodes", value: "8", basis: "plus 1 that started before this range and adds to its days" },
    { name: "Average severity", value: "4.8", basis: "out of 10, from 4 of 8 episodes" },
    { name: "Highest severity", value: "8", basis: "out of 10, from 4 of 8 episodes" },
    { name: "Average duration", value: "3 h 53 min", basis: "from 4 of 8 episodes" },
  ]);
  expect(medicationFacts(en, medicationStats(DOSES, range))).toEqual([
    { name: "Days with medication", value: "3", basis: null },
    { name: "Doses", value: "5", basis: null },
  ]);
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
  expect(startDayNote(en, 0)).toBe(
    "An episode that is ongoing, or whose end date is not known, counts for its start day only.",
  );
  expect(startDayNote(en, 1)).toContain("That applies to 1 episode here, so");
  expect(startDayNote(en, 2)).toContain("2 episodes here");
});
