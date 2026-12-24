import type { EpisodeFields } from "@/features/episodes/domain/episode";
import type { Tally } from "@/features/insights/domain/stats";
import type { LocalDate } from "@/lib/dates";

/*
 * One invented person's records, used by every example on the public page so
 * that the calendar, the figures and the list agree with each other. The page
 * labels them as examples wherever they appear.
 */

export const EXAMPLE_MONTH = "2026-11";
export const EXAMPLE_TODAY: LocalDate = "2026-11-30";

type Example = Pick<EpisodeFields, "type" | "status" | "startDate" | "endDate" | "painPeak"> & {
  time: string;
  hours: number;
};

const ended = (
  type: Example["type"],
  startDate: LocalDate,
  painPeak: number | null,
  time: string,
  hours: number,
  endDate: LocalDate = startDate,
): Example => ({ type, status: "ended", startDate, endDate, painPeak, time, hours });

/** November, newest last. The 9th runs into the 10th. */
export const EXAMPLE_EPISODES: readonly Example[] = [
  ended("migraine", "2026-11-02", 7, "07:40", 11),
  ended("headache", "2026-11-05", 3, "16:15", 2),
  ended("migraine", "2026-11-09", 8, "21:05", 19, "2026-11-10"),
  ended("migraine", "2026-11-14", 5, "10:30", 6),
  ended("headache", "2026-11-19", 4, "13:50", 3),
  ended("migraine", "2026-11-23", 6, "14:32", 9),
  ended("migraine", "2026-11-27", null, "06:10", 5),
];

/** November's figures, as Insights would give them for these records. */
export const EXAMPLE_NOVEMBER = {
  migraineDays: 6,
  averageSeverity: 5.5,
  withSeverity: 6,
  episodes: 7,
  highest: 8,
};

/** Migraine days in the three months up to the example's today. */
export const EXAMPLE_BY_MONTH = [
  { month: "2026-09", days: 3 },
  { month: "2026-10", days: 5 },
  { month: "2026-11", days: EXAMPLE_NOVEMBER.migraineDays },
] as const;

/** Where it hurt in November: 5 of the 7 episodes have a place recorded. */
export const EXAMPLE_PLACES: Tally = {
  answered: 5,
  items: [
    { id: "temple_right", count: 4 },
    { id: "eye_right", count: 3 },
    { id: "forehead", count: 2 },
    { id: "back", count: 1 },
  ],
};

/** The report's three months. */
export const EXAMPLE_REPORT = {
  from: "2026-09-01" as LocalDate,
  to: "2026-11-30" as LocalDate,
  migraineDays: 14,
  averageSeverity: 5.8,
  withSeverity: 16,
  episodes: 18,
  symptomCount: 11,
};
