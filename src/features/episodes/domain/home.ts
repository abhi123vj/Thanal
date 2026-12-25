import { addDays, localDateOf, localTimeOf } from "@/lib/dates";
import { isProblem, type Problem, type Text } from "@/lib/i18n";
import {
  ENDED_UNKNOWN,
  endedAt,
  type Episode,
  type EpisodeFields,
  episodeFieldsSchema,
  type EpisodeType,
  LONG_EPISODE_MS,
} from "./episode";

/** For Home, by the device's clock ("14:32"). */
export const greeting = (time: string) =>
  time < "05:00" || time >= "21:00"
    ? "night"
    : time < "12:00"
      ? "morning"
      : time < "17:00"
        ? "afternoon"
        : "evening";

/** "Asha" from "Asha Menon". Null when there is no name to use. */
export function firstName(displayName: string | null | undefined): string | null {
  const first = displayName?.trim().split(/\s+/)[0];
  return first ? first : null;
}

/** "AM" from "Asha Menon", "A" from "asha@example.com". */
export function initials(displayName: string | null | undefined, email: string | null): string {
  const words = displayName?.trim().split(/\s+/).filter(Boolean) ?? [];
  const first = words[0] ?? email ?? "";
  const last = words.length > 1 ? (words.at(-1) ?? "") : "";
  // Array.from keeps a Malayalam letter or an emoji whole.
  const letter = (word: string) => Array.from(word)[0] ?? "";
  return (letter(first) + letter(last)).toLocaleUpperCase();
}

/** "about 2 h 10 min so far", or null in the first minute and when only the date is known. */
export function soFarText(text: Text, e: EpisodeFields, now: Date): string | null {
  const elapsed = now.getTime() - e.startAt.getTime();
  if (e.startPrecision === "dateOnly" || elapsed < 60_000) return null;
  return text.t("home.soFar", {
    duration: text.about(text.duration(elapsed), e.startPrecision === "approximate"),
  });
}

/** For sentences, where "Not sure since 14:32" would not make sense. */
export const episodeName = ({ t }: Text, type: EpisodeType) =>
  type === "unsure" ? t("episode.episode") : t(`labels.type.${type}`);

/** "14:32", "20 Dec, about 14:32". The date is left out when it is today. */
function when(
  text: Text, date: string, at: Date | null, approximate: boolean, zone: string, now: Date,
) {
  const today = localDateOf(now, zone);
  const day = date.slice(0, 4) === today.slice(0, 4) ? text.shortDate(date) : text.date(date);
  if (!at) return date === today ? text.t("dates.today") : day;
  const time = text.about(text.time(localTimeOf(at, zone)), approximate);
  return date === today ? time : `${day}, ${time}`;
}

export const startText = (text: Text, e: EpisodeFields, now: Date) =>
  when(
    text,
    e.startDate,
    e.startPrecision === "dateOnly" ? null : e.startAt,
    e.startPrecision === "approximate",
    e.timeZone,
    now,
  );

/** null when the end is not known. */
export const endText = (text: Text, e: EpisodeFields, now: Date) =>
  e.endDate && when(text, e.endDate, e.endAt, e.endPrecision === "approximate", e.timeZone, now);

/** EP-10. Only a question: nothing is ever ended automatically. */
export const isLong = (e: EpisodeFields, now: Date) =>
  now.getTime() - e.startAt.getTime() > LONG_EPISODE_MS;

/**
 * Ends the episode now. If this device's clock is behind the recorded start,
 * the end is kept as "not known" rather than refused. So is the end of one
 * open for over 72 hours: it was probably forgotten, and "now" would add days
 * of migraine that never were (D-70). The person is asked when it ended.
 */
export function endNow(e: EpisodeFields, now: Date) {
  if (isLong(e, now)) return ENDED_UNKNOWN;
  const end = endedAt(now, e.timeZone);
  return episodeFieldsSchema.safeParse({ ...e, ...end }).success ? end : ENDED_UNKNOWN;
}

/** Why these times cannot be saved, or null. */
export function timeProblem(changed: EpisodeFields, now: Date): Problem | null {
  const latest = changed.endAt ?? changed.startAt;
  if (latest > now || changed.startAt > now) return "future";
  // Someone halfway through typing a year.
  if (changed.startDate < "2000" || (changed.endDate && changed.endDate < "2000")) {
    return "year";
  }
  const message = episodeFieldsSchema.safeParse(changed).error?.issues[0]?.message;
  return message === undefined ? null : isProblem(message) ? message : "invalid";
}

type Taken = { episodeId: string | null; category: string; effect: string | null };

/** Doses to ask "Did it help?" about. A preventive is not taken for one attack. */
export const askedAbout = <D extends Taken>(doses: readonly D[], episodeId: string): D[] =>
  doses.filter((d) => d.episodeId === episodeId && d.category !== "preventive");

/**
 * EP-9. The newest episode from the last 7 days that lacks severity, symptoms,
 * an end, its effect on the day, or whether its medication helped. None during
 * an attack, which must not be interrupted.
 */
export function episodeToComplete(
  episodes: readonly Episode[],
  now: Date,
  doses: readonly Taken[] = [],
): Episode | null {
  if (episodes.some((e) => e.status === "ongoing")) return null;
  return (
    episodes.find(
      (e) =>
        !e.detailsDismissed &&
        e.startDate >= addDays(localDateOf(now, e.timeZone), -7) &&
        (e.painPeak === null ||
          e.symptomIds.length === 0 ||
          !e.endDate ||
          e.impact === null ||
          askedAbout(doses, e.id).some((d) => d.effect === null)),
    ) ?? null
  );
}
