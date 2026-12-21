import { createTranslator } from "use-intl/core";
import { type LocalDate, type LocalMonth, type LocalTime, startOfMonth } from "../dates";
import { type Clock, DEFAULT_CLOCK } from "./clock";
import en from "./messages/en.json";
import ml from "./messages/ml.json";

/**
 * All words shown to people come from the two message files. Code that needs
 * words is given a `Text`; there is no current language held in a variable,
 * because the server answers people with different languages at the same time.
 */
export const LOCALES = ["en", "ml"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Each language in its own words, so that its readers can find it. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ml: "മലയാളം" };

export type Messages = typeof en;
// Typed from English, so a message missing in Malayalam does not compile.
const MESSAGES: Record<Locale, Messages> = { en, ml };

/** Why something typed cannot be saved. Shown with t(`problems.${problem}`). */
export type Problem = keyof Messages["problems"];
export const isProblem = (value: string | undefined): value is Problem =>
  value !== undefined && Object.hasOwn(en.problems, value);

const translator = (locale: Locale) =>
  createTranslator<Messages>({
    locale,
    messages: MESSAGES[locale],
    onError(error) {
      // Tests must see it. People get the key, and nothing is written to a log.
      if (process.env.NODE_ENV !== "production") throw error;
    },
  });

function createText(locale: Locale, clock: Clock) {
  const t = translator(locale);
  const format = (options: Intl.DateTimeFormatOptions) => {
    // Malayalam also uses the digits 0 to 9, which is what people there write.
    const intl = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN-u-nu-latn" : "en-GB", {
      timeZone: "UTC",
      ...options,
    });
    return (date: LocalDate) => intl.format(new Date(`${date}T00:00:00Z`));
  };
  const weekday = format({ weekday: "long", day: "numeric", month: "long" });
  const month = format({ month: "long", year: "numeric" });
  const shortMonth = format({ month: "short" });
  const number = new Intl.NumberFormat(locale === "ml" ? "ml-IN-u-nu-latn" : "en-GB");

  return {
    locale,
    clock,
    t,
    /**
     * "2:30 PM" or "14:30", as chosen. Every time on screen goes through here.
     * AM and PM stay in English letters in Malayalam, as people write them.
     */
    time(value: LocalTime): string {
      if (clock === "24") return value;
      const hour = Number(value.slice(0, 2));
      return `${hour % 12 || 12}:${value.slice(3, 5)}\u00a0${hour < 12 ? "AM" : "PM"}`;
    },
    /** "20 December 2026" */
    date: format({ day: "numeric", month: "long", year: "numeric" }),
    /** "20 Dec 2026", for a date field */
    fieldDate: format({ day: "numeric", month: "short", year: "numeric" }),
    /** "20 Dec" */
    shortDate: format({ day: "numeric", month: "short" }),
    /** "20 December" */
    dayMonth: format({ day: "numeric", month: "long" }),
    /** "Monday, 21 December" */
    weekday: (date: LocalDate) => weekday(date).replace(/^([A-Za-z]+) /, "$1, "),
    /** "Mon" */
    shortWeekday: format({ weekday: "short" }),
    /** "Monday" */
    weekdayName: format({ weekday: "long" }),
    /** "December 2026" */
    month: (value: LocalMonth) => month(startOfMonth(value)),
    /** "Dec" */
    shortMonth: (value: LocalMonth) => shortMonth(startOfMonth(value)),
    /** "2,000" */
    number: (value: number) => number.format(value),
    /** "about 22:00" when it is approximate. */
    about: (value: string, approximate: boolean) =>
      approximate ? t("common.about", { value }) : value,
    /** "45 min", "4 h 30 min", "3 days 2 h 5 min" */
    duration(ms: number): string {
      const minutes = Math.max(0, Math.round(ms / 60_000));
      const days = Math.floor(minutes / 1440);
      const hours = Math.floor((minutes % 1440) / 60);
      const rest = minutes % 60;
      return [
        days > 0 && t("dates.days", { count: days }),
        hours > 0 && t("dates.hours", { count: hours }),
        (rest > 0 || minutes === 0) && t("dates.minutes", { count: rest }),
      ]
        .filter(Boolean)
        .join(" ");
    },
  };
}

/** One language: its messages, and its way of writing dates, times and durations. */
export type Text = ReturnType<typeof createText>;
export type MessageKey = Parameters<Text["t"]>[0];

const made = new Map<string, Text>();
/** The same object every time, so it can be a dependency of an effect or a memo. */
export function getText(locale: Locale, clock: Clock = DEFAULT_CLOCK): Text {
  const key = `${locale}-${clock}`;
  let text = made.get(key);
  if (!text) made.set(key, (text = createText(locale, clock)));
  return text;
}
