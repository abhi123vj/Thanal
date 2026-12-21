import { addMonths, isLocalDate, type LocalDate, type LocalTime } from "../dates";
import type { Text } from ".";

const pad = (n: number, size = 2) => String(n).padStart(size, "0");

/** "14:30", "2:30 PM", "2.30pm" or "2 pm" as HH:MM. null when it is not (yet) a time. */
export function parseTime(typed: string): LocalTime | null {
  const match = /^(\d{1,2})(?:[:.](\d{2}))?\s*(?:([ap])\.?m?\.?)?$/i.exec(typed.trim());
  if (!match) return null;
  const [, hours, minutes, half] = match;
  // A number alone is a time someone is still typing.
  if (minutes === undefined && half === undefined) return null;
  let hour = Number(hours);
  const minute = Number(minutes ?? 0);
  if (minute > 59) return null;
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half.toLowerCase() === "p" ? 12 : 0);
  }
  return hour > 23 ? null : `${pad(hour)}:${pad(minute)}`;
}

/** "2026-12-20", "20/12/2026", or as the app writes it, "20 Dec 2026". */
export function parseDate(text: Text, typed: string): LocalDate | null {
  const value = typed.trim();
  const valid = (date: string) => (isLocalDate(date) ? date : null);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return valid(value);
  // Day first, as the app writes dates in both languages.
  const numbers = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  if (numbers) return valid(`${numbers[3]}-${pad(Number(numbers[2]))}-${pad(Number(numbers[1]))}`);
  const year = /(?<!\d)\d{4}(?!\d)/.exec(value)?.[0];
  const day = /(?<!\d)\d{1,2}(?!\d)/.exec(value)?.[0];
  if (!year || !day) return null;
  const lower = value.toLocaleLowerCase();
  for (let i = 0; i < 12; i++) {
    const month = addMonths(`${year}-01`, i);
    const short = text.shortMonth(month).toLocaleLowerCase();
    // British English shortens September to "Sept".
    if (lower.includes(text.locale === "en" ? short.slice(0, 3) : short)) {
      return valid(`${month}-${pad(Number(day))}`);
    }
  }
  return null;
}
