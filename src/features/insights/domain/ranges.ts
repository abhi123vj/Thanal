import {
  addDays, addMonths, daysBetween, endOfMonth, isLocalDate, type LocalDate, monthOf, startOfMonth,
} from "@/lib/dates";
import type { Problem, Text } from "@/lib/i18n";

/** Both days included. */
export type DateRange = { from: LocalDate; to: LocalDate };

export const RANGE_MONTHS = [1, 3, 6, 12] as const;
export type RangeMonths = (typeof RANGE_MONTHS)[number];
export const DEFAULT_MONTHS: RangeMonths = 3;


/** Whole calendar months, ending with the current one so far. */
export const lastMonths = (count: number, today: LocalDate): DateRange => ({
  from: startOfMonth(addMonths(monthOf(today), 1 - count)),
  to: today,
});

export const RECENT = ["30days", "90days", "6months"] as const;
export type Recent = (typeof RECENT)[number];

/** Counted back from today, not by whole months. Six months back is the day after the same date. */
export function recentRange(recent: Recent, today: LocalDate): DateRange {
  if (recent !== "6months") return { from: addDays(today, recent === "30days" ? -29 : -89), to: today };
  const month = addMonths(monthOf(today), -6);
  const sameDay = addDays(startOfMonth(month), Number(today.slice(8)) - 1);
  const last = endOfMonth(month);
  return { from: addDays(sameDay < last ? sameDay : last, 1), to: today };
}

/** Why a chosen range cannot be used, or null. */
export function rangeError({ from, to }: DateRange, today: LocalDate): Problem | null {
  if (!isLocalDate(from) || !isLocalDate(to)) return "chooseBothDates";
  // Someone halfway through typing a year, which would be thousands of months.
  if (from < "2000" || to < "2000") return "year";
  if (from > to) return "rangeReversed";
  return to > today ? "rangeFuture" : null;
}

export const formatRange = ({ t, date }: Text, { from, to }: DateRange) =>
  from === to ? date(from) : t("dates.range", { from: date(from), to: date(to) });

/** The same number of days, ending the day before (REP-6). */
export function previousRange({ from, to }: DateRange): DateRange {
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}

/**
 * What a range is compared with. For whole months, the same days of the months
 * before: 1 October to 21 December goes with 1 July to 21 September, so a month
 * that is not over is never set against a whole one. For own dates, the same
 * number of days just before.
 */
export function comparisonRange(range: DateRange, months: number | null): DateRange {
  if (months === null) return previousRange(range);
  const month = addMonths(monthOf(range.to), -months);
  const sameDay = addDays(startOfMonth(month), Number(range.to.slice(8)) - 1);
  const last = endOfMonth(month);
  return {
    from: startOfMonth(addMonths(monthOf(range.from), -months)),
    to: sameDay < last ? sameDay : last,
  };
}

/** Both days included. */
export const lengthOf = ({ from, to }: DateRange) => daysBetween(from, to) + 1;

/** "1–21 Dec", "5 Dec". For two days of the same month. */
export const formatDays = ({ t, shortDate, shortMonth }: Text, { from, to }: DateRange) =>
  from === to
    ? shortDate(to)
    : t("dates.daysOfMonth", {
        from: Number(from.slice(8)),
        to: Number(to.slice(8)),
        month: shortMonth(monthOf(to)),
      });
