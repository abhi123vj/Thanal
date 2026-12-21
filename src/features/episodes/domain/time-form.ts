import {
  daysBetween,
  isLocalDate,
  type LocalDate,
  localDateOf,
  type LocalTime,
  localTimeOf,
} from "@/lib/dates";
import {
  ENDED_UNKNOWN,
  endedOn,
  type EpisodeFields,
  LONG_EPISODE_MS,
  startedOn,
  STILL_GOING,
} from "./episode";

/** Start and end belong together: one is only valid beside the other. */
export type EpisodeTimes = Pick<
  EpisodeFields,
  "startAt" | "startPrecision" | "startDate" | "status" | "endAt" | "endPrecision" | "endDate"
>;

export const END_KINDS = ["ongoing", "time", "date", "unknown"] as const;
export type EndKind = (typeof END_KINDS)[number];
export const END_LABELS: Record<EndKind, string> = {
  ongoing: "Still ongoing",
  time: "Ended at a time",
  date: "Ended on a date",
  unknown: "Ended, not sure when",
};

/** What the inputs hold. "" is an empty input. */
export type TimeForm = {
  startDate: LocalDate;
  startTime: LocalTime;
  startApproximate: boolean;
  end: EndKind;
  endDate: LocalDate;
  endTime: LocalTime;
  endApproximate: boolean;
};
/** Stands in for a half-typed time, which browsers report as empty. */
export const PARTIAL_TIME = "partial";

export type TimeErrors = Partial<
  Record<"startDate" | "startTime" | "endDate" | "endTime", string>
>;
export type TimeResult =
  | { ok: true; times: EpisodeTimes; isLong: boolean }
  | { ok: false; errors: TimeErrors };

/** A past episode has usually ended, and saying so claims nothing about when. */
export const emptyTimeForm = (startDate: LocalDate): TimeForm => ({
  startDate,
  startTime: "",
  startApproximate: false,
  end: "unknown",
  endDate: "",
  endTime: "",
  endApproximate: false,
});

export function toTimeForm(times: EpisodeTimes, timeZone: string): TimeForm {
  const { startAt, startPrecision, startDate, status, endAt, endDate, endPrecision } = times;
  return {
    startDate,
    startTime: startPrecision === "dateOnly" ? "" : localTimeOf(startAt, timeZone),
    startApproximate: startPrecision === "approximate",
    end: status === "ongoing" ? "ongoing" : endAt ? "time" : endDate ? "date" : "unknown",
    endDate: endDate ?? "",
    endTime: endAt ? localTimeOf(endAt, timeZone) : "",
    endApproximate: endPrecision === "approximate",
  };
}

const MINUTE = 60_000;
// Typing a year passes through years such as 0002, which must not be saved.
const isPlausible = (date: string) => isLocalDate(date) && date >= "1900-01-01";
const precision = (approximate: boolean) => (approximate ? "approximate" : "exact");

/**
 * Pass the stored times when editing: an instant whose date and time were not
 * changed is kept as it was, since the inputs show neither its seconds nor
 * which of two repeated hours it is in.
 */
export function readTimeForm(
  form: TimeForm,
  timeZone: string,
  now: Date,
  stored?: EpisodeTimes,
): TimeResult {
  const errors: TimeErrors = {};
  const today = localDateOf(now, timeZone);
  const before = stored && toTimeForm(stored, timeZone);
  // Another device's clock may be slightly ahead.
  const isFuture = (at: Date) => at.getTime() >= now.getTime() + MINUTE;

  const start = isPlausible(form.startDate)
    ? startedOn(
        form.startDate,
        form.startTime === PARTIAL_TIME ? null : form.startTime || null,
        timeZone,
        precision(form.startApproximate),
      )
    : null;
  if (!start) errors.startDate = "Choose the date it started.";
  else if (form.startDate > today) errors.startDate = "The start cannot be in the future.";
  if (form.startTime === PARTIAL_TIME) {
    errors.startTime = "Complete the time, or clear it.";
  } else if (start && form.startTime) {
    if (before?.startDate === form.startDate && before.startTime === form.startTime) {
      start.startAt = stored!.startAt;
    }
    if (!errors.startDate && isFuture(start.startAt)) {
      errors.startTime = "The start cannot be in the future.";
    }
  }

  let end = form.end === "ongoing" ? STILL_GOING : ENDED_UNKNOWN;
  if (form.end === "time" || form.end === "date") {
    const hasTime = form.end === "time" && form.endTime !== "" && form.endTime !== PARTIAL_TIME;
    if (!isPlausible(form.endDate)) errors.endDate = "Choose the date it ended.";
    else if (form.endDate > today) errors.endDate = "The end cannot be in the future.";
    else if (start && !errors.startDate && form.endDate < form.startDate) {
      errors.endDate = "The end is before the start.";
    }
    if (form.end === "time" && !hasTime) errors.endTime = "Choose the time it ended.";

    if (!errors.endDate && !errors.endTime) {
      end = endedOn(
        form.endDate,
        hasTime ? form.endTime : null,
        timeZone,
        precision(form.endApproximate),
      );
      if (end.endAt) {
        if (before?.endDate === form.endDate && before.endTime === form.endTime) {
          end = { ...end, endAt: stored!.endAt };
        }
        const from = start && form.startTime ? start.startAt : null;
        const endAt = from ? notBefore(end.endAt!, from, timeZone) : end.endAt!;
        end = { ...end, endAt };
        if (isFuture(endAt)) errors.endTime = "The end cannot be in the future.";
        else if (from && !errors.startTime && endAt < from) {
          errors.endTime =
            form.endDate === form.startDate
              ? "The end is before the start. If it ended after midnight, choose the next day."
              : "The end is before the start.";
        }
      }
    }
  }

  if (!start || Object.keys(errors).length > 0) return { ok: false, errors };
  const times = { ...start, ...end };
  return { ok: true, times, isLong: isLongerThanLimit(times) };
}

/**
 * Two readings of a wall-clock time that would otherwise end before the start:
 * the same minute as a start with seconds, and the second of a repeated hour.
 */
function notBefore(end: Date, start: Date, timeZone: string): Date {
  if (end >= start) return end;
  if (start.getTime() - end.getTime() < MINUTE) return start;
  for (const shift of [30, 60]) {
    const later = new Date(end.getTime() + shift * MINUTE);
    if (later >= start && localTimeOf(later, timeZone) === localTimeOf(end, timeZone)) return later;
  }
  return end;
}

function isLongerThanLimit(t: EpisodeTimes): boolean {
  if (!t.endDate) return false;
  return t.endAt && t.startPrecision !== "dateOnly"
    ? t.endAt.getTime() - t.startAt.getTime() > LONG_EPISODE_MS
    : daysBetween(t.startDate, t.endDate) > 3;
}

/** When it happened is the same, whatever the precision. */
export const sameMoments = (a: EpisodeTimes, b: EpisodeTimes) =>
  a.startAt.getTime() === b.startAt.getTime() &&
  a.endAt?.getTime() === b.endAt?.getTime() &&
  a.endDate === b.endDate &&
  a.status === b.status;

export const sameTimes = (a: EpisodeTimes, b: EpisodeTimes) =>
  sameMoments(a, b) &&
  a.startPrecision === b.startPrecision &&
  a.endPrecision === b.endPrecision;

/**
 * Compares clocks, not names: one place can have two names, such as
 * Asia/Kolkata and Asia/Calcutta. Half a year on catches daylight saving.
 */
export function hasSameClock(a: string, b: string, around: Date): boolean {
  if (a === b) return true;
  return [0, 91, 182, 273].every((days) => {
    const at = new Date(around.getTime() + days * 86_400_000);
    return localDateOf(at, a) === localDateOf(at, b) && localTimeOf(at, a) === localTimeOf(at, b);
  });
}
