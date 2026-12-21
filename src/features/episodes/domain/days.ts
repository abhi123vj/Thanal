import { eachDay, type LocalDate } from "@/lib/dates";
import type { EpisodeFields } from "./episode";

type Dated = Pick<EpisodeFields, "type" | "status" | "startDate" | "endDate">;

/** An ongoing or open-ended episode counts for its start day only (D-06). */
export const lastCountedDay = (e: Dated): LocalDate =>
  e.status === "ended" && e.endDate ? e.endDate : e.startDate;

export const touchesRange = (e: Dated, from: LocalDate, to: LocalDate) =>
  e.startDate <= to && lastCountedDay(e) >= from;

/** The episode's counted days inside a range. */
export function countedDays(e: Dated, from: LocalDate, to: LocalDate): LocalDate[] {
  const last = lastCountedDay(e);
  return eachDay(e.startDate > from ? e.startDate : from, last < to ? last : to);
}

/**
 * Milliseconds covered by any of these spans. Episodes may overlap (D-08), and
 * an hour that two of them share is still one hour.
 */
export function coveredMs(spans: readonly (readonly [number, number])[]): number {
  let total = 0;
  let reached = -Infinity;
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (to <= reached) continue;
    total += to - Math.max(from, reached);
    reached = to;
  }
  return total;
}

/** What a check-in says about its day. */
export type ReportedDay = {
  date: LocalDate;
  hadHeadache: boolean | null;
  hadMigraine: boolean | null;
};

/**
 * D-06. Migraine days are a subset of headache days, which must be labelled
 * "Headache days (including migraine)". D-41: a check-in that says yes adds
 * its day; one that says no takes nothing away.
 */
export function countDays(
  episodes: readonly Dated[],
  from: LocalDate,
  to: LocalDate,
  checkIns: readonly ReportedDay[] = [],
) {
  const migraine = new Set<LocalDate>();
  const headache = new Set<LocalDate>();
  for (const episode of episodes) {
    for (const day of countedDays(episode, from, to)) {
      headache.add(day);
      if (episode.type === "migraine") migraine.add(day);
    }
  }
  /** Days that only a check-in counts, so the figures can say how many. */
  const fromCheckIns = new Set<LocalDate>();
  for (const { date, hadHeadache, hadMigraine } of checkIns) {
    if (date < from || date > to || !(hadHeadache || hadMigraine)) continue;
    if (!headache.has(date)) fromCheckIns.add(date);
    headache.add(date);
    if (hadMigraine) migraine.add(date);
  }
  return { migraine, headache, fromCheckIns };
}
