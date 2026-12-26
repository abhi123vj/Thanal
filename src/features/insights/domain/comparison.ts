import type { LocalDate } from "@/lib/dates";
import type { CheckIn } from "../../check-ins/domain/check-in";
import type { Episode } from "../../episodes/domain/episode";
import type { Dose } from "../../medications/domain/medication";
import { comparisonRange, type DateRange } from "./ranges";
import { episodeStats, hasRecords, medicationStats } from "./stats";

/** The three lists every figure is worked out from. */
export type Source = {
  episodes: readonly Episode[];
  doses: readonly Dose[];
  checkIns: readonly CheckIn[];
};

/** Of fewer than this, one episode more or less would move a percentage by over 10. */
export const MIN_FOR_PERCENT = 10;

/** A whole percentage, or null when there are too few for one to mean anything. */
export const percentOf = (count: number, total: number): number | null =>
  total < MIN_FOR_PERCENT ? null : Math.round((count / total) * 100);

export const MEASURES = [
  "migraineDays", "headacheDays", "episodes", "averageSeverity", "averageDuration", "medicationDays",
] as const;
export type Measure = (typeof MEASURES)[number];

export type Change = {
  measure: Measure;
  /** null: not recorded, or too few for an average. Never 0. */
  now: number | null;
  then: number | null;
  /** now - then, as they are shown. null when it would mislead. */
  difference: number | null;
  percent: number | null;
};

export type Comparison = {
  current: DateRange;
  previous: DateRange;
  /** "partial": recording began during the previous period. "none": it holds no record. */
  status: "ready" | "partial" | "none";
  changes: Change[];
};

export const changeOf = (comparison: Comparison, measure: Measure) =>
  comparison.changes.find((c) => c.measure === measure);

const MINUTE = 60_000;

/** Never says better or worse: that is not ours to judge. */
export function compare(
  source: Source,
  range: DateRange,
  months: number | null,
  firstRecord: LocalDate | null,
): Comparison {
  const previous = comparisonRange(range, months);
  const status =
    firstRecord === null || !hasRecords(source, previous)
      ? "none"
      : firstRecord > previous.from
        ? "partial"
        : "ready";
  const figures = (period: DateRange): Record<Measure, number | null> => {
    const stats = episodeStats(source.episodes, period, source.checkIns);
    // For attacks only: a daily preventive would hide any change (D-70).
    const { acute } = medicationStats(source.doses, period).categories;
    const { average } = stats.severity;
    const { averageMs } = stats.duration;
    return {
      migraineDays: stats.migraineDays,
      headacheDays: stats.headacheDays,
      episodes: stats.episodes,
      // Rounded as they are shown, so that the difference is the one people see.
      averageSeverity: average === null ? null : Math.round(average * 10) / 10,
      averageDuration: averageMs === null ? null : Math.round(averageMs / MINUTE) * MINUTE,
      // No dose logged does not mean that none was taken.
      medicationDays: acute.doses === 0 ? null : acute.days,
    };
  };
  const now = figures(range);
  const then = status === "none" ? null : figures(previous);
  return {
    current: range,
    previous,
    status,
    changes: MEASURES.map((measure) => {
      const a = now[measure];
      const b = then?.[measure] ?? null;
      const difference =
        a === null || b === null || status !== "ready" ? null : Math.round((a - b) * 10) / 10;
      // A share of a 0 to 10 score, or of a few days, says nothing.
      const isCount = measure !== "averageSeverity" && measure !== "averageDuration";
      const percent =
        difference && isCount && b !== null && b >= MIN_FOR_PERCENT
          ? Math.round((difference / b) * 100)
          : null;
      return { measure, now: a, then: b, difference, percent };
    }),
  };
}
