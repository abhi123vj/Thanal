import {
  addDays, addMonths, daysBetween, formatDate, type LocalDate, monthOf, startOfMonth,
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

export const formatRange = ({ from, to }: DateRange) =>
  from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`;

/** The same number of days, ending the day before (REP-6). */
export function previousRange({ from, to }: DateRange): DateRange {
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}
