import {
  addDays, formatDate, formatDuration, formatShortDate, localDateOf, localTimeOf,
} from "@/lib/dates";
import {
  ENDED_UNKNOWN,
  endedAt,
  type Episode,
  type EpisodeFields,
  episodeFieldsSchema,
  type EpisodeType,
  LONG_EPISODE_MS,
  TYPE_LABELS,
} from "./episode";

/** For Home, by the device's clock ("14:32"). */
export const greeting = (time: string) =>
  time < "05:00" || time >= "18:00"
    ? "Good evening"
    : time < "12:00"
      ? "Good morning"
      : "Good afternoon";

/** "about 2 h 10 min so far", or null in the first minute and when only the date is known. */
export function soFarText(e: EpisodeFields, now: Date): string | null {
  const elapsed = now.getTime() - e.startAt.getTime();
  if (e.startPrecision === "dateOnly" || elapsed < 60_000) return null;
  const about = e.startPrecision === "approximate" ? "about " : "";
  return `${about}${formatDuration(elapsed)} so far`;
}

/** For sentences, where "Not sure since 14:32" would not make sense. */
export const episodeName = (type: EpisodeType) =>
  type === "unsure" ? "Episode" : TYPE_LABELS[type];

/** "14:32", "20 Dec, about 14:32". The date is left out when it is today. */
function when(date: string, at: Date | null, approximate: boolean, zone: string, now: Date) {
  const today = localDateOf(now, zone);
  const day = date.slice(0, 4) === today.slice(0, 4) ? formatShortDate(date) : formatDate(date);
  if (!at) return date === today ? "today" : day;
  const time = `${approximate ? "about " : ""}${localTimeOf(at, zone)}`;
  return date === today ? time : `${day}, ${time}`;
}

export const startText = (e: EpisodeFields, now: Date) =>
  when(
    e.startDate,
    e.startPrecision === "dateOnly" ? null : e.startAt,
    e.startPrecision === "approximate",
    e.timeZone,
    now,
  );

/** null when the end is not known. */
export const endText = (e: EpisodeFields, now: Date) =>
  e.endDate && when(e.endDate, e.endAt, e.endPrecision === "approximate", e.timeZone, now);

/** EP-10. Only a question: nothing is ever ended automatically. */
export const isLong = (e: EpisodeFields, now: Date) =>
  now.getTime() - e.startAt.getTime() > LONG_EPISODE_MS;

/**
 * Ends the episode now. If this device's clock is behind the recorded start,
 * the end is kept as "not known" rather than refused.
 */
export function endNow(e: EpisodeFields, now: Date) {
  const end = endedAt(now, e.timeZone);
  return episodeFieldsSchema.safeParse({ ...e, ...end }).success ? end : ENDED_UNKNOWN;
}

/** Why these times cannot be saved, or null. */
export function timeProblem(changed: EpisodeFields, now: Date): string | null {
  const latest = changed.endAt ?? changed.startAt;
  if (latest > now || changed.startAt > now) return "That is in the future.";
  // Someone halfway through typing a year.
  if (changed.startDate < "2000" || (changed.endDate && changed.endDate < "2000")) {
    return "Check the year.";
  }
  return episodeFieldsSchema.safeParse(changed).error?.issues[0]?.message ?? null;
}

/**
 * EP-9. The newest episode from the last 7 days that lacks severity, symptoms
 * or an end. None during an attack, which must not be interrupted.
 */
export function episodeToComplete(episodes: readonly Episode[], now: Date): Episode | null {
  if (episodes.some((e) => e.status === "ongoing")) return null;
  return (
    episodes.find(
      (e) =>
        !e.detailsDismissed &&
        e.startDate >= addDays(localDateOf(now, e.timeZone), -7) &&
        (e.painPeak === null || e.symptomIds.length === 0 || !e.endDate),
    ) ?? null
  );
}
