import {
  eachMonth, endOfMonth, type LocalDate, type LocalMonth, monthOf, startOfMonth,
} from "@/lib/dates";
import { countDays, touchesRange } from "../../episodes/domain/days";
import { durationOf, type Episode, type Impact } from "../../episodes/domain/episode";
import type { Category, Dose, Effect } from "../../medications/domain/medication";
import type { DateRange } from "./ranges";

/** Averages of fewer values than this are hidden (PRD calculation rules). */
export const MIN_FOR_AVERAGE = 3;

const within = (date: LocalDate, { from, to }: DateRange) => from <= date && date <= to;

function average(values: readonly number[]): number | null {
  if (values.length < MIN_FOR_AVERAGE) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export type EpisodeStats = {
  /** Episodes that start in the range. Everything but the days is about these. */
  episodes: number;
  migraineDays: number;
  /** Includes migraine days, and must be labelled so (D-06). */
  headacheDays: number;
  /** Started before the range, but add to its days. */
  startedBefore: number;
  /** Ongoing or open-ended, so counted for the start day only. */
  startDayOnly: number;
  severity: { count: number; average: number | null; max: number | null };
  duration: { count: number; averageMs: number | null };
  symptoms: { answered: number; items: { id: string; count: number }[] };
  impact: Record<Impact | "notRecorded", number>;
};

export function episodeStats(all: readonly Episode[], range: DateRange): EpisodeStats {
  const touching = all.filter((e) => touchesRange(e, range.from, range.to));
  const episodes = touching.filter((e) => within(e.startDate, range));
  const days = countDays(touching, range.from, range.to);

  const severities = episodes.flatMap((e) => (e.painPeak === null ? [] : [e.painPeak]));
  const durations = episodes.flatMap((e) => durationOf(e) ?? []);

  const uses = new Map<string, number>();
  const impact = { normal: 0, reduced: 0, mostly_stopped: 0, in_bed: 0, notRecorded: 0 };
  for (const e of episodes) {
    for (const id of new Set(e.symptomIds)) uses.set(id, (uses.get(id) ?? 0) + 1);
    impact[e.impact ?? "notRecorded"] += 1;
  }

  return {
    episodes: episodes.length,
    migraineDays: days.migraine.size,
    headacheDays: days.headache.size,
    startedBefore: touching.length - episodes.length,
    startDayOnly: episodes.filter((e) => !e.endDate).length,
    severity: {
      count: severities.length,
      average: average(severities),
      max: severities.length ? Math.max(...severities) : null,
    },
    duration: { count: durations.length, averageMs: average(durations) },
    symptoms: {
      answered: episodes.filter((e) => e.symptomIds.length > 0).length,
      items: [...uses]
        .map(([id, count]) => ({ id, count }))
        .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
    },
    impact,
  };
}

export type MedicationSummary = {
  name: string;
  category: Category;
  days: number;
  doses: number;
  /** How often each answer to "Did it help?" was recorded. */
  effects: Record<Effect | "notRecorded", number>;
};
export type MedicationStats = { days: number; doses: number; medications: MedicationSummary[] };

/**
 * Grouped by the name saved with each dose, not by the medication's ID: if one
 * is renamed to a different medicine, their histories must not be merged.
 */
export function medicationStats(all: readonly Dose[], range: DateRange): MedicationStats {
  const doses = all.filter((d) => within(d.takenDate, range));
  const groups = new Map<string, Dose[]>();
  for (const dose of doses) {
    const key = dose.medicationName.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), dose]);
  }
  const distinctDays = (list: readonly Dose[]) => new Set(list.map((d) => d.takenDate)).size;
  const medications = [...groups.values()].flatMap((group) => {
    const [first] = group;
    if (!first) return [];
    const effects = { none: 0, some: 0, good: 0, notRecorded: 0 };
    for (const dose of group) effects[dose.effect ?? "notRecorded"] += 1;
    const { medicationName: name, category } = first;
    return { name, category, days: distinctDays(group), doses: group.length, effects };
  });
  return {
    days: distinctDays(doses),
    doses: doses.length,
    // By name, so the order says nothing about which one helped.
    medications: medications.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** The day recording began: earlier months have no data, which is not zero. */
export function firstRecordDate(
  episodes: readonly Episode[],
  doses: readonly Dose[],
): LocalDate | null {
  const dates = [...episodes.map((e) => e.startDate), ...doses.map((d) => d.takenDate)];
  return dates.reduce<LocalDate | null>((min, d) => (min === null || d < min ? d : min), null);
}

type MonthCounts = { episodes: number; migraineDays: number; headacheDays: number };
export type MonthStats = { month: LocalMonth } & (
  | ({ coverage: "full" | "soFar" | "partial" } & MonthCounts)
  | ({ coverage: "none" } & Record<keyof MonthCounts, null>)
);

export function monthlyStats(
  episodes: readonly Episode[],
  range: DateRange,
  today: LocalDate,
  firstRecord: LocalDate | null,
): MonthStats[] {
  return eachMonth(monthOf(range.from), monthOf(range.to)).map((month) => {
    if (!firstRecord || month < monthOf(firstRecord)) {
      return { month, coverage: "none", episodes: null, migraineDays: null, headacheDays: null };
    }
    const first = startOfMonth(month);
    const last = endOfMonth(month);
    const from = first > range.from ? first : range.from;
    const to = last < range.to ? last : range.to;
    const { episodes: count, migraineDays, headacheDays } = episodeStats(episodes, { from, to });
    const coverage =
      from > first
        ? "partial"
        : month === monthOf(today) && to === today
          ? "soFar"
          : to < last
            ? "partial"
            : "full";
    return { month, coverage, episodes: count, migraineDays, headacheDays };
  });
}
