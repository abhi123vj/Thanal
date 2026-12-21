/**
 * The only code that converts between instants and local dates. Every function
 * takes the time zone; none reads the device's zone except deviceTimeZone().
 */

/** YYYY-MM-DD */
export type LocalDate = string;
/** YYYY-MM */
export type LocalMonth = string;
/** HH:MM, 24-hour */
export type LocalTime = string;

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;
const pad = (n: number, size = 2) => String(n).padStart(size, "0");

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsIn(instant: Date, timeZone: string) {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, format);
  }
  const found: Record<string, number> = {};
  for (const { type, value } of format.formatToParts(instant)) {
    found[type] = Number(value);
  }
  const get = (name: string) => found[name] ?? 0;
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** True only for days that exist, so 2026-02-30 is refused. */
export function isLocalDate(value: string): boolean {
  return DATE.test(value) && fromUtc(toUtc(value)) === value;
}

/** Calendar arithmetic uses UTC midnight as a plain day number. */
function toUtc(date: LocalDate): number {
  const match = DATE.exec(date);
  if (!match) throw new RangeError("Not a local date");
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}
function fromUtc(ms: number): LocalDate {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function localDateOf(instant: Date, timeZone: string): LocalDate {
  const p = partsIn(instant, timeZone);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

export function localTimeOf(instant: Date, timeZone: string): LocalTime {
  const p = partsIn(instant, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Milliseconds the zone is ahead of UTC at an instant. */
function offsetAt(ms: number, timeZone: string): number {
  const p = partsIn(new Date(ms), timeZone);
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return local - Math.floor(ms / 1000) * 1000;
}

/**
 * The instant of a wall-clock time. A time repeated when clocks go back means
 * the first one. A time skipped when clocks go forward moves on by the gap.
 */
export function toInstant(
  date: LocalDate,
  time: LocalTime,
  timeZone: string,
): Date {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  const wall = toUtc(date) + (hour * 60 + minute) * 60_000;
  const before = offsetAt(wall - DAY_MS, timeZone);
  const after = offsetAt(wall + DAY_MS, timeZone);
  const first = wall - before;
  if (offsetAt(first, timeZone) === before) return new Date(first);
  const second = wall - after;
  if (offsetAt(second, timeZone) === after) return new Date(second);
  return new Date(first);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Every day from `from` to `to`, both included. */
export function eachDay(from: LocalDate, to: LocalDate): LocalDate[] {
  const days: LocalDate[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

export const monthOf = (date: LocalDate): LocalMonth => date.slice(0, 7);
export const startOfMonth = (month: LocalMonth): LocalDate => `${month}-01`;
export const endOfMonth = (month: LocalMonth): LocalDate =>
  addDays(startOfMonth(addMonths(month, 1)), -1);

export function addMonths(month: LocalMonth, count: number): LocalMonth {
  const [year = 0, number = 1] = month.split("-").map(Number);
  const total = year * 12 + number - 1 + count;
  return `${pad(Math.floor(total / 12), 4)}-${pad((((total % 12) + 12) % 12) + 1)}`;
}

/** Every month from `from` to `to`, both included. */
export function eachMonth(from: LocalMonth, to: LocalMonth): LocalMonth[] {
  const months: LocalMonth[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) months.push(m);
  return months;
}

/** 0 for Monday to 6 for Sunday. */
export function weekdayOf(date: LocalDate): number {
  return (new Date(toUtc(date)).getUTCDay() + 6) % 7;
}

const day = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
const dayLong = day({ day: "numeric", month: "long", year: "numeric" });
const dayShort = day({ day: "numeric", month: "short" });
const dayWeek = day({ weekday: "long", day: "numeric", month: "long" });
const monthLong = day({ month: "long", year: "numeric" });
const monthShort = day({ month: "short" });

/** "20 December 2026" */
export const formatDate = (date: LocalDate) => dayLong.format(toUtc(date));
/** "20 Dec" */
export const formatShortDate = (date: LocalDate) => dayShort.format(toUtc(date));
/** "Monday, 21 December" */
export const formatWeekday = (date: LocalDate) => dayWeek.format(toUtc(date)).replace(/^(\w+) /, "$1, ");
/** "December 2026" */
export const formatMonth = (month: LocalMonth) =>
  monthLong.format(toUtc(startOfMonth(month)));
/** "Dec" */
export const formatShortMonth = (month: LocalMonth) =>
  monthShort.format(toUtc(startOfMonth(month)));

/** "45 min", "4 h 30 min", "3 days 2 h" */
export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  const parts = [
    days > 0 && `${days} ${days === 1 ? "day" : "days"}`,
    hours > 0 && `${hours} h`,
    days === 0 && (rest > 0 || hours === 0) && `${rest} min`,
  ];
  return parts.filter(Boolean).join(" ");
}
