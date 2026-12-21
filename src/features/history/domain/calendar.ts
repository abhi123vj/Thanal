import {
  addDays,
  addMonths,
  daysBetween,
  eachDay,
  endOfMonth,
  formatDate,
  type LocalDate,
  type LocalMonth,
  monthOf,
  startOfMonth,
  weekdayOf,
} from "@/lib/dates";
import {
  countDays, countedDays, type ReportedDay, touchesRange,
} from "../../episodes/domain/days";
import type { EpisodeFields } from "../../episodes/domain/episode";

type Dated = Pick<EpisodeFields, "type" | "status" | "startDate" | "endDate">;
type Taken = { takenDate: LocalDate };

export type CalendarDay = {
  date: LocalDate;
  /** An episode of any other type is marked as "other headache" (D-06). */
  mark: "migraine" | "headache" | null;
  episodeCount: number;
  selectable: boolean;
  /** "20 December, migraine, 2 episodes" */
  label: string;
};

export const episodesOn = <E extends Dated>(episodes: readonly E[], date: LocalDate): E[] =>
  episodes.filter((e) => touchesRange(e, date, date));

/** Weeks from Monday to Sunday. null fills the days of other months. */
export function buildMonth(
  month: LocalMonth,
  episodes: readonly Dated[],
  doses: readonly Taken[],
  lastDay: LocalDate,
  checkIns: readonly ReportedDay[] = [],
): (CalendarDay | null)[][] {
  const from = startOfMonth(month);
  const to = endOfMonth(month);
  const touching = episodes.filter((e) => touchesRange(e, from, to));
  // D-41: a check-in that says yes marks its day too.
  const { migraine, headache } = countDays(touching, from, to, checkIns);
  const others = countDays(
    touching.filter((e) => e.type !== "migraine"),
    from,
    to,
    checkIns.filter((c) => c.hadHeadache && !c.hadMigraine),
  ).headache;
  const checkedIn = new Set(checkIns.map((c) => c.date));
  const episodeCounts = tally(touching.flatMap((e) => countedDays(e, from, to)));
  const doseCounts = tally(doses.map((d) => d.takenDate));

  const cells: (CalendarDay | null)[] = Array(weekdayOf(from)).fill(null);
  for (const date of eachDay(from, to)) {
    const episodeCount = episodeCounts.get(date) ?? 0;
    const doseCount = doseCounts.get(date) ?? 0;
    const kinds = [migraine.has(date) && "migraine", others.has(date) && "other headache"];
    const parts = [
      // The year is in the month heading.
      formatDate(date).replace(/ \d+$/, ""),
      kinds.filter(Boolean).join(" and "),
      episodeCount > 0 && plural(episodeCount, "episode"),
      episodeCount === 0 &&
        (doseCount > 0 || checkedIn.has(date) ? "no episodes" : "nothing recorded"),
      doseCount > 0 && plural(doseCount, "dose"),
      checkedIn.has(date) && "checked in",
    ];
    cells.push({
      date,
      mark: migraine.has(date) ? "migraine" : headache.has(date) ? "headache" : null,
      episodeCount,
      selectable: date <= lastDay,
      label: parts.filter(Boolean).join(", "),
    });
  }
  while (cells.length % 7 > 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function tally(dates: readonly LocalDate[]): Map<LocalDate, number> {
  const counts = new Map<LocalDate, number>();
  for (const date of dates) counts.set(date, (counts.get(date) ?? 0) + 1);
  return counts;
}

/**
 * The last day that can be selected. It is today, unless a record made in a
 * time zone further ahead already has tomorrow's date.
 */
export function lastCalendarDay(
  today: LocalDate,
  episodes: readonly Dated[],
  doses: readonly Taken[],
  checkIns: readonly { date: LocalDate }[] = [],
): LocalDate {
  let last = today;
  for (const { startDate } of episodes) if (startDate > last) last = startDate;
  for (const { takenDate } of doses) if (takenDate > last) last = takenDate;
  for (const { date } of checkIns) if (date > last) last = date;
  return last;
}

/**
 * Whether to explain that an open episode is marked on its start day only: one
 * started this month, or is still going on after starting earlier.
 */
export const hasOpenEpisode = (episodes: readonly Dated[], month: LocalMonth) =>
  episodes.some(
    (e) =>
      (monthOf(e.startDate) === month && !e.endDate) ||
      (e.status === "ongoing" && monthOf(e.startDate) < month),
  );

/** Where a key moves to in the calendar, or null if it is not a movement key. */
export function moveDay(date: LocalDate, key: string, lastDay: LocalDate): LocalDate | null {
  const month = monthOf(date);
  const inMonth = (count: number) => {
    const target = addMonths(month, count);
    const day = addDays(startOfMonth(target), daysBetween(startOfMonth(month), date));
    return monthOf(day) === target ? day : endOfMonth(target);
  };
  const moves: Record<string, () => LocalDate> = {
    ArrowLeft: () => addDays(date, -1),
    ArrowRight: () => addDays(date, 1),
    ArrowUp: () => addDays(date, -7),
    ArrowDown: () => addDays(date, 7),
    // The ends of the week, without leaving the month.
    Home: () => later(addDays(date, -weekdayOf(date)), startOfMonth(month)),
    End: () => earlier(addDays(date, 6 - weekdayOf(date)), endOfMonth(month)),
    PageUp: () => inMonth(-1),
    PageDown: () => inMonth(1),
  };
  const move = Object.hasOwn(moves, key) ? moves[key] : undefined;
  return move ? earlier(move(), lastDay) : null;
}
const earlier = (a: LocalDate, b: LocalDate) => (a < b ? a : b);
const later = (a: LocalDate, b: LocalDate) => (a > b ? a : b);
