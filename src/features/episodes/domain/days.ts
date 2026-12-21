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
 * D-06. Migraine days are a subset of headache days, which must be labelled
 * "Headache days (including migraine)".
 */
export function countDays(episodes: readonly Dated[], from: LocalDate, to: LocalDate) {
  const migraine = new Set<LocalDate>();
  const headache = new Set<LocalDate>();
  for (const episode of episodes) {
    for (const day of countedDays(episode, from, to)) {
      headache.add(day);
      if (episode.type === "migraine") migraine.add(day);
    }
  }
  return { migraine, headache };
}
