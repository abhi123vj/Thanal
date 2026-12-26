import {
  eachMonth, endOfMonth, type LocalDate, type LocalMonth, monthOf, startOfMonth,
} from "@/lib/dates";
import { countDays, countedDays, coveredMs, type ReportedDay, touchesRange } from "../../episodes/domain/days";
import {
  type CheckIn,
  reportsClearDay,
  type ScaleField,
} from "../../check-ins/domain/check-in";
import type { AuraAnswer, Helped, WarningLead } from "../../episodes/domain/details";
import { durationOf, type Episode, type Impact } from "../../episodes/domain/episode";
import { CATEGORIES, type Category, type Dose, type Effect } from "../../medications/domain/medication";
import type { DateRange } from "./ranges";

/** Averages of fewer values than this are hidden (PRD calculation rules). */
export const MIN_FOR_AVERAGE = 3;

export const within = (date: LocalDate, { from, to }: DateRange) => from <= date && date <= to;

export function average(values: readonly number[]): number | null {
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
  /** The migraines among them: migraine days may be missing. */
  migraineStartDayOnly: number;
  /** Began before the range and still open, so none of its days here are counted. */
  openFromBefore: number;
  /** Headache days that only a check-in counts (D-41). */
  checkInOnlyDays: number;
  severity: { count: number; average: number | null; max: number | null };
  duration: { count: number; averageMs: number | null };
  symptoms: Tally;
  /** Recorded alongside episodes, never causes (TRG-3). */
  triggers: Tally;
  locations: Tally;
  relief: ReliefStats;
  warnings: WarningStats;
  impact: Record<Impact | "notRecorded", number>;
};

/** How many episodes had each answer, out of those with any answer. */
export type Tally = { answered: number; items: { id: string; count: number }[] };

/** Like a tally, with the answers to "Did it help?" for each method (EP-14). */
export type ReliefStats = {
  answered: number;
  items: { id: string; count: number; helped: Record<Helped | "notRecorded", number> }[];
};

/** EP-15. Signs are out of the episodes with any named, answers out of those answered. */
export type WarningStats = {
  answers: Record<AuraAnswer, number>;
  signs: Tally;
  leads: Record<WarningLead, number>;
};

function warningStats(episodes: readonly Episode[]): WarningStats {
  const answers = { yes: 0, no: 0, unsure: 0 };
  const leads = { under_1h: 0, "1h_to_6h": 0, "6h_to_24h": 0, over_24h: 0 };
  for (const { warning } of episodes) {
    if (warning) answers[warning.present] += 1;
    if (warning?.lead) leads[warning.lead] += 1;
  }
  return { answers, leads, signs: tally(episodes, (e) => e.warning?.signIds ?? []) };
}

function reliefStats(episodes: readonly Episode[]): ReliefStats {
  const { answered, items } = tally(episodes, (e) => e.reliefMethods.map((r) => r.id));
  return {
    answered,
    items: items.map(({ id, count }) => {
      const helped = { yes: 0, some: 0, no: 0, notRecorded: 0 };
      for (const e of episodes) {
        const used = e.reliefMethods.find((r) => r.id === id);
        if (used) helped[used.helped ?? "notRecorded"] += 1;
      }
      return { id, count, helped };
    }),
  };
}

export function tally(episodes: readonly Episode[], idsOf: (e: Episode) => readonly string[]): Tally {
  const uses = new Map<string, number>();
  for (const e of episodes) {
    for (const id of new Set(idsOf(e))) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return {
    answered: episodes.filter((e) => idsOf(e).length > 0).length,
    items: [...uses]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
  };
}

export function episodeStats(
  all: readonly Episode[],
  range: DateRange,
  checkIns: readonly ReportedDay[] = [],
): EpisodeStats {
  const touching = all.filter((e) => touchesRange(e, range.from, range.to));
  const episodes = touching.filter((e) => within(e.startDate, range));
  const days = countDays(touching, range.from, range.to, checkIns);

  const severities = episodes.flatMap((e) => (e.painPeak === null ? [] : [e.painPeak]));
  const durations = episodes.flatMap((e) => durationOf(e) ?? []);

  const impact = { normal: 0, reduced: 0, mostly_stopped: 0, in_bed: 0, notRecorded: 0 };
  for (const e of episodes) impact[e.impact ?? "notRecorded"] += 1;

  return {
    episodes: episodes.length,
    migraineDays: days.migraine.size,
    headacheDays: days.headache.size,
    startedBefore: touching.length - episodes.length,
    startDayOnly: episodes.filter((e) => !e.endDate).length,
    migraineStartDayOnly: episodes.filter((e) => !e.endDate && e.type === "migraine").length,
    openFromBefore: all.filter((e) => e.status === "ongoing" && e.startDate < range.from).length,
    checkInOnlyDays: days.fromCheckIns.size,
    severity: {
      count: severities.length,
      average: average(severities),
      max: severities.length ? Math.max(...severities) : null,
    },
    duration: { count: durations.length, averageMs: average(durations) },
    symptoms: tally(episodes, (e) => e.symptomIds),
    triggers: tally(episodes, (e) => e.triggerIds),
    locations: tally(episodes, (e) => e.painLocationIds),
    relief: reliefStats(episodes),
    warnings: warningStats(episodes),
    impact,
  };
}

export type RecordedTime = { count: number; ms: number; approximate: boolean };

/**
 * Time in episodes that start in the range and have both times. Overlapping
 * episodes count once. Ongoing ones are left out: their length is not known yet.
 */
export function recordedTime(all: readonly Episode[], range: DateRange): RecordedTime {
  const timed = all.filter((e) => within(e.startDate, range) && durationOf(e) !== null);
  return {
    count: timed.length,
    ms: coveredMs(timed.map((e) => [e.startAt.getTime(), e.endAt?.getTime() ?? 0] as const)),
    approximate: timed.some(
      (e) => e.startPrecision === "approximate" || e.endPrecision === "approximate",
    ),
  };
}

export type MedicationSummary = {
  name: string;
  /** Of the medication list, so its dates can be shown (MED-8). */
  medicationIds: string[];
  category: Category;
  days: number;
  doses: number;
  /** Every category its doses were logged under. More than one is worth checking. */
  categories: Category[];
  /** Different episodes its doses were logged for. */
  episodes: number;
  /** The doses as typed, each once. Not interpreted. */
  amounts: string[];
  /** How often each answer to "Did it help?" was recorded. */
  effects: Record<Effect | "notRecorded", number>;
};
export type MedicationStats = {
  /** Three doses on one day are three doses, and one day. */
  days: number;
  doses: number;
  /** Different episodes with a dose logged for them. */
  episodes: number;
  categories: Record<Category, { days: number; doses: number }>;
  medications: MedicationSummary[];
};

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
  const distinctEpisodes = (list: readonly Dose[]) =>
    new Set(list.flatMap((d) => d.episodeId ?? [])).size;
  const inCategory = (category: Category) => {
    const list = doses.filter((d) => d.category === category);
    return { days: distinctDays(list), doses: list.length };
  };
  const medications = [...groups.values()].flatMap((group) => {
    const [first] = group;
    if (!first) return [];
    const effects = { none: 0, some: 0, good: 0, notRecorded: 0 };
    for (const dose of group) effects[dose.effect ?? "notRecorded"] += 1;
    const { medicationName: name, category } = first;
    const medicationIds = [...new Set(group.map((d) => d.medicationId))];
    return {
      name,
      medicationIds,
      category,
      categories: CATEGORIES.filter((c) => group.some((d) => d.category === c)),
      days: distinctDays(group),
      doses: group.length,
      episodes: distinctEpisodes(group),
      amounts: [...new Set(group.flatMap((d) => d.dose ?? []))],
      effects,
    };
  });
  return {
    days: distinctDays(doses),
    doses: doses.length,
    episodes: distinctEpisodes(doses),
    categories: {
      acute: inCategory("acute"),
      preventive: inCategory("preventive"),
      other: inCategory("other"),
    },
    // By name, so the order says nothing about which one helped.
    medications: medications.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** The same figures for each category that has doses, by the category saved with the dose. */
export const categoryStats = (doses: readonly Dose[], range: DateRange) =>
  CATEGORIES.map((category) => ({
    category,
    stats: medicationStats(doses.filter((d) => d.category === category), range),
  })).filter(({ stats }) => stats.doses > 0);

/** The day recording began: earlier months have no data, which is not zero. */
export function firstRecordDate(
  episodes: readonly Episode[],
  doses: readonly Dose[],
  checkIns: readonly { date: LocalDate }[] = [],
): LocalDate | null {
  const dates = [
    ...episodes.map((e) => e.startDate),
    ...doses.map((d) => d.takenDate),
    ...checkIns.map((c) => c.date),
  ];
  return dates.reduce<LocalDate | null>((min, d) => (min === null || d < min ? d : min), null);
}

type MonthCounts = { episodes: number; migraineDays: number; headacheDays: number };
/**
 * "none" is before the first record. "empty" is later, but nothing of any kind
 * was recorded. Neither says there were no headaches, so neither has figures.
 * 0 is only for a month with other records, such as check-ins, and no episode.
 */
export type MonthStats = {
  month: LocalMonth;
  /** The first record ever, when it came after the month's first counted day. */
  since: LocalDate | null;
} & (
  | ({ coverage: "full" | "soFar" | "partial" } & MonthCounts)
  | ({ coverage: "none" | "empty" } & Record<keyof MonthCounts, null>)
);

/** Whether anything at all was recorded in a range. */
export const hasRecords = (
  { episodes, doses, checkIns }: {
    episodes: readonly Episode[];
    doses: readonly { takenDate: LocalDate }[];
    checkIns: readonly { date: LocalDate }[];
  },
  range: DateRange,
): boolean =>
  episodes.some((e) => touchesRange(e, range.from, range.to)) ||
  doses.some((d) => within(d.takenDate, range)) ||
  checkIns.some((c) => within(c.date, range));

export function monthlyStats(
  episodes: readonly Episode[],
  range: DateRange,
  today: LocalDate,
  firstRecord: LocalDate | null,
  checkIns: readonly ReportedDay[] = [],
  doses: readonly { takenDate: LocalDate }[] = [],
): MonthStats[] {
  return eachMonth(monthOf(range.from), monthOf(range.to)).map((month) => {
    const blank = { month, since: null, episodes: null, migraineDays: null, headacheDays: null };
    if (!firstRecord || month < monthOf(firstRecord)) return { ...blank, coverage: "none" };
    const first = startOfMonth(month);
    const last = endOfMonth(month);
    const from = first > range.from ? first : range.from;
    const to = last < range.to ? last : range.to;
    if (!hasRecords({ episodes, doses, checkIns }, { from, to })) {
      return { ...blank, coverage: "empty" };
    }
    const { episodes: count, migraineDays, headacheDays } = episodeStats(
      episodes,
      { from, to },
      checkIns,
    );
    const since = firstRecord > from ? firstRecord : null;
    const coverage =
      from > first
        ? "partial"
        : month === monthOf(today) && to === today
          ? "soFar"
          : to < last
            ? "partial"
            : "full";
    return { month, since, coverage, episodes: count, migraineDays, headacheDays };
  });
}

export type SeriesPoint = { id: string; date: LocalDate; type: Episode["type"]; value: number };
/** `missing` episodes have no value. They are left out, never drawn as 0. */
export type Series = { points: SeriesPoint[]; missing: number };

/** One value for each episode that starts in the range, oldest first. Not averages. */
export function episodeSeries(
  all: readonly Episode[],
  range: DateRange,
  valueOf: (e: Episode) => number | null,
): Series {
  const episodes = all
    .filter((e) => within(e.startDate, range))
    .toSorted((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const points = episodes.flatMap((e) => {
    const value = valueOf(e);
    return value === null ? [] : [{ id: e.id, date: e.startDate, type: e.type, value }];
  });
  return { points, missing: episodes.length - points.length };
}

export type ScaleSummary = { count: number; average: number | null };
export type CheckInStats = {
  /** Days with a check-in in the range. */
  days: number;
  /** Days the person said had no headache and no migraine, and nothing else says so. */
  clearDays: number;
  /** Days with an explicit No to migraine, and no episode that is or may be one. */
  noMigraineDays: number;
  scales: Record<ScaleField, ScaleSummary>;
  custom: { id: string; summary: ScaleSummary }[];
};

/** Check-ins in a range. Averages follow the same minimum as for episodes. */
export function checkInStats(
  all: readonly CheckIn[],
  episodes: readonly Episode[],
  range: DateRange,
): CheckInStats {
  const checkIns = all.filter((c) => within(c.date, range));
  const { headache } = countDays(
    episodes.filter((e) => touchesRange(e, range.from, range.to)),
    range.from,
    range.to,
  );
  const maybeMigraine = new Set(
    episodes
      .filter((e) => e.type !== "headache" && touchesRange(e, range.from, range.to))
      .flatMap((e) => countedDays(e, range.from, range.to)),
  );
  const summary = (values: readonly number[]): ScaleSummary => ({
    count: values.length,
    average: average(values),
  });
  const scale = (field: ScaleField) =>
    summary(checkIns.flatMap((c) => (c[field] === null ? [] : [c[field]])));
  const customIds = [...new Set(checkIns.flatMap((c) => Object.keys(c.customFactors)))].sort();
  return {
    days: checkIns.length,
    clearDays: checkIns.filter((c) => reportsClearDay(c) && !headache.has(c.date)).length,
    noMigraineDays: checkIns.filter((c) => c.hadMigraine === false && !maybeMigraine.has(c.date))
      .length,
    scales: {
      wellbeing: scale("wellbeing"),
      sleepQuality: scale("sleepQuality"),
      stress: scale("stress"),
      hydration: scale("hydration"),
    },
    custom: customIds.map((id) => ({
      id,
      summary: summary(checkIns.flatMap((c) => c.customFactors[id] ?? [])),
    })),
  };
}
