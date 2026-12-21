import { formatDuration } from "@/lib/dates";
import { type EpisodeStats, type MedicationStats, MIN_FOR_AVERAGE } from "./stats";

/** One statistic in words. Insights and reports both use these, so they agree. */
export type Fact = {
  name: string;
  /** null when it is hidden. Then `basis` says what is missing. */
  value: string | null;
  basis: string | null;
};

export const HEADACHE_DAYS = "Headache days (including migraine)";

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function episodeFacts(stats: EpisodeStats): Fact[] {
  const { episodes, severity, duration, startedBefore } = stats;
  const from = (n: number) => `from ${n} of ${count(episodes, "episode")}`;
  const needs = (what: string, n: number) =>
    `Needs ${MIN_FOR_AVERAGE} episodes with ${what} recorded. ${n || "None"} so far.`;
  return [
    { name: "Migraine days", value: String(stats.migraineDays), basis: null },
    { name: HEADACHE_DAYS, value: String(stats.headacheDays), basis: null },
    {
      name: "Episodes",
      value: String(episodes),
      basis:
        startedBefore > 0
          ? `plus ${startedBefore} that started before this range and ${
              startedBefore === 1 ? "adds" : "add"
            } to its days`
          : null,
    },
    severity.average === null
      ? { name: "Average severity", value: null, basis: needs("severity", severity.count) }
      : {
          name: "Average severity",
          value: severity.average.toFixed(1),
          basis: `out of 10, ${from(severity.count)}`,
        },
    severity.max === null
      ? { name: "Highest severity", value: null, basis: "No severity recorded" }
      : {
          name: "Highest severity",
          value: String(severity.max),
          basis: `out of 10, ${from(severity.count)}`,
        },
    duration.averageMs === null
      ? {
          name: "Average duration",
          value: null,
          basis: needs("start and end times", duration.count),
        }
      : {
          name: "Average duration",
          value: formatDuration(duration.averageMs),
          basis: from(duration.count),
        },
  ];
}

export const medicationFacts = (stats: MedicationStats): Fact[] => [
  { name: "Days with medication", value: String(stats.days), basis: null },
  { name: "Doses", value: String(stats.doses), basis: null },
];

/** How open episodes are counted (D-06), and how many that affects. */
export function startDayNote(affected: number): string {
  const rule =
    "An episode that is ongoing, or whose end date is not known, counts for its start day only.";
  return affected === 0
    ? rule
    : `${rule} That applies to ${count(affected, "episode")} here, so the days may be undercounted.`;
}
