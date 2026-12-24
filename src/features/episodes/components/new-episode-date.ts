import type { LocalDate } from "@/lib/dates";

/**
 * The day chosen on the calendar for a new episode. It is kept in memory rather than in the URL,
 * because dates of episodes must not appear in addresses.
 */
let chosenDate: LocalDate | null = null;

export function setNewEpisodeDate(date: LocalDate): void {
  chosenDate = date;
}

export function takeNewEpisodeDate(): LocalDate | null {
  const date = chosenDate;
  chosenDate = null;
  return date;
}
