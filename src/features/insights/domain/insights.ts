import { addMonths, endOfMonth, type LocalDate, type LocalMonth, startOfMonth } from "@/lib/dates";
import { breakdown, medicationMonths, sidesOf } from "./breakdown";
import { compare, type Source } from "./comparison";
import { patternsIn } from "./patterns";
import type { DateRange } from "./ranges";
import { durationSpread, severitySpread } from "./spread";
import {
  checkInStats, episodeStats, firstRecordDate, medicationStats, monthlyStats, type MonthStats,
  within,
} from "./stats";

/**
 * Everything Insights and the report show for a range, worked out once and
 * from the same records, so that no two sections can disagree. `months` is
 * null for own dates.
 */
export function insightsFor(
  source: Source,
  range: DateRange,
  months: number | null,
  today: LocalDate,
) {
  const { episodes, doses, checkIns } = source;
  const firstRecord = firstRecordDate(episodes, doses, checkIns);
  const withDose = new Set(doses.map((d) => d.episodeId));
  const byMonth = monthlyStats(episodes, range, today, firstRecord, checkIns, doses);
  const found = {
    months: byMonth,
    severity: severitySpread(episodes, range),
    duration: durationSpread(episodes, range),
    symptoms: breakdown(episodes, range, (e) => e.symptomIds),
    locations: breakdown(episodes, range, (e) => e.painLocationIds),
  };
  return {
    ...found,
    range,
    firstRecord,
    stats: episodeStats(episodes, range, checkIns),
    sides: sidesOf(episodes, range),
    medication: medicationStats(doses, range),
    /** Medication for attacks only (D-70). */
    medicationMonths: medicationMonths(doses.filter((d) => d.category === "acute"), range),
    checkIn: checkInStats(checkIns, episodes, range),
    /** Episodes that start in the range and have a dose logged for them. */
    recordedMedication: episodes.filter((e) => within(e.startDate, range) && withDose.has(e.id))
      .length,
    comparison: compare(source, range, months, firstRecord),
    patterns: patternsIn(found),
  };
}
export type Insights = ReturnType<typeof insightsFor>;

/**
 * The month before, to set a month beside. null unless both are whole: a month
 * that is not over, or began partway, must not be compared with a full one.
 */
export function monthBefore(
  source: Source,
  month: MonthStats,
  today: LocalDate,
  firstRecord: LocalDate | null,
): (MonthStats & { month: LocalMonth; migraineDays: number; headacheDays: number; episodes: number }) | null {
  if (month.coverage !== "full" || month.since) return null;
  const before = addMonths(month.month, -1);
  const [found] = monthlyStats(
    source.episodes,
    { from: startOfMonth(before), to: endOfMonth(before) },
    today,
    firstRecord,
    source.checkIns,
    source.doses,
  );
  return found?.coverage === "full" && !found.since ? found : null;
}
