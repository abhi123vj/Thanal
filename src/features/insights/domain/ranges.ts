import {
  addDays, addMonths, daysBetween, formatDate, formatShortDate, isLocalDate, type LocalDate, monthOf, startOfMonth,
} from "@/lib/dates";

/** Both days included. */
export type DateRange = { from: LocalDate; to: LocalDate };

export const RANGE_MONTHS = [1, 3, 6, 12] as const;
export type RangeMonths = (typeof RANGE_MONTHS)[number];
export const DEFAULT_MONTHS: RangeMonths = 3;

export const monthsLabel = (count: number) => `${count} ${count === 1 ? "month" : "months"}`;

/** Whole calendar months, ending with the current one so far. */
export const lastMonths = (count: number, today: LocalDate): DateRange => ({
  from: startOfMonth(addMonths(monthOf(today), 1 - count)),
  to: today,
});

/** Why a chosen range cannot be used, or null. */
export function rangeError({ from, to }: DateRange, today: LocalDate): string | null {
  if (!isLocalDate(from) || !isLocalDate(to)) return "Choose both dates.";
  // Someone halfway through typing a year, which would be thousands of months.
  if (from < "2000" || to < "2000") return "Check the year.";
  if (from > to) return "The first day is after the last day.";
  return to > today ? "The last day cannot be after today." : null;
}

export const formatRange = ({ from, to }: DateRange) =>
  from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`;

/** The same number of days, ending the day before (REP-6). */
export function previousRange({ from, to }: DateRange): DateRange {
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}

/** "1–21 Dec", "5 Dec". For two days of the same month. */
export const formatDays = ({ from, to }: DateRange) =>
  from === to ? formatShortDate(to) : `${Number(from.slice(8))}–${formatShortDate(to)}`;
