import { localTimeOf } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { durationOf, type EpisodeFields, severityBand } from "./episode";

/** "20 December 2026, about 22:00", or only the date when that is all we know. */
export function describeStart(text: Text, e: EpisodeFields): string {
  const date = text.date(e.startDate);
  return e.startPrecision === "dateOnly"
    ? date
    : `${date}, ${text.about(localTimeOf(e.startAt, e.timeZone), e.startPrecision === "approximate")}`;
}

/** "Ongoing", "Ended, time not known", "21 Dec, about 02:30" */
export function describeEnd(text: Text, e: EpisodeFields): string {
  if (e.status === "ongoing") return text.t("episode.ongoing");
  if (!e.endDate) return text.t("episode.endUnknown");
  const date = text.shortDate(e.endDate);
  return e.endAt
    ? `${date}, ${text.about(localTimeOf(e.endAt, e.timeZone), e.endPrecision === "approximate")}`
    : date;
}

/** null when it cannot be known. */
export function describeDuration(text: Text, e: EpisodeFields): string | null {
  const ms = durationOf(e);
  if (ms === null) return null;
  const about = e.startPrecision === "approximate" || e.endPrecision === "approximate";
  return text.about(text.duration(ms), about);
}

/** "No pain", "7, severe" */
export function severityText({ t }: Text, value: number): string {
  const word = t(`labels.severity.${severityBand(value)}`);
  return value === 0 ? word : t("labels.severity.value", { value, word });
}
