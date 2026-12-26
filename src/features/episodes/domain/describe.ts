import { localTimeOf } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { warningSignLabel } from "./details";
import { durationOf, type EpisodeFields, severityBand } from "./episode";

/** "20 December 2026, about 22:00", or only the date when that is all we know. */
export function describeStart(text: Text, e: EpisodeFields): string {
  const date = text.date(e.startDate);
  return e.startPrecision === "dateOnly"
    ? date
    : `${date}, ${text.about(text.time(localTimeOf(e.startAt, e.timeZone)), e.startPrecision === "approximate")}`;
}

/** "Ongoing", "Ended, time not known", "21 Dec, about 02:30" */
export function describeEnd(text: Text, e: EpisodeFields): string {
  if (e.status === "ongoing") return text.t("episode.ongoing");
  if (!e.endDate) return text.t("episode.endUnknown");
  const date = text.shortDate(e.endDate);
  return e.endAt
    ? `${date}, ${text.about(text.time(localTimeOf(e.endAt, e.timeZone)), e.endPrecision === "approximate")}`
    : date;
}

/**
 * The times only, for a list that shows the start date beside them:
 * "14:32 – 18:40", "22:10 – 21 Dec, 02:30", "14:32". null when no time is known.
 */
export function describeSpan(text: Text, e: EpisodeFields): string | null {
  const clock = (at: Date, approximate: boolean) =>
    text.about(text.time(localTimeOf(at, e.timeZone)), approximate);
  const start =
    e.startPrecision === "dateOnly" ? null : clock(e.startAt, e.startPrecision === "approximate");
  const endTime = e.endAt && clock(e.endAt, e.endPrecision === "approximate");
  const endDay = e.endDate && e.endDate !== e.startDate ? text.shortDate(e.endDate) : null;
  const end = [endDay, endTime].filter(Boolean).join(", ");
  if (start && end) return `${start} – ${end}`;
  return start ?? (end ? text.t("episode.endedAt", { when: end }) : null);
}

/** null when it cannot be known. */
export function describeDuration(text: Text, e: EpisodeFields): string | null {
  const ms = durationOf(e);
  if (ms === null) return null;
  const about = e.startPrecision === "approximate" || e.endPrecision === "approximate";
  return text.about(text.duration(ms), about);
}

/** "Yes: Yawning, Stiff neck. First sign: 1 to 6 hours before", or null when not recorded. */
export function describeWarning(text: Text, { warning }: EpisodeFields): string | null {
  if (!warning) return null;
  const { t } = text;
  const answer = t(`labels.warningAnswer.${warning.present}`);
  const signs = warning.signIds.map((id) => warningSignLabel(text, id)).join(", ");
  return [
    signs ? t("common.labelled", { label: answer, value: signs }) : answer,
    warning.lead &&
      t("episode.warningFirst", { when: t(`labels.warningLead.${warning.lead}`) }),
  ]
    .filter(Boolean)
    .join(". ");
}

/** "No pain", "7, severe" */
export function severityText({ t }: Text, value: number): string {
  const word = t(`labels.severity.${severityBand(value)}`);
  return value === 0 ? word : t("labels.severity.value", { value, word });
}
