import { formatDate, formatDuration, formatShortDate, localTimeOf } from "@/lib/dates";
import { durationOf, type EpisodeFields } from "./episode";

const time = (at: Date, zone: string, approximate: boolean) =>
  `${approximate ? "about " : ""}${localTimeOf(at, zone)}`;

/** "20 December 2026, about 22:00", or only the date when that is all we know. */
export function describeStart(e: EpisodeFields): string {
  const date = formatDate(e.startDate);
  return e.startPrecision === "dateOnly"
    ? date
    : `${date}, ${time(e.startAt, e.timeZone, e.startPrecision === "approximate")}`;
}

/** "Ongoing", "Ended, time not known", "21 Dec, about 02:30" */
export function describeEnd(e: EpisodeFields): string {
  if (e.status === "ongoing") return "Ongoing";
  if (!e.endDate) return "Ended, time not known";
  const date = formatShortDate(e.endDate);
  return e.endAt
    ? `${date}, ${time(e.endAt, e.timeZone, e.endPrecision === "approximate")}`
    : date;
}

/** null when it cannot be known. */
export function describeDuration(e: EpisodeFields): string | null {
  const ms = durationOf(e);
  if (ms === null) return null;
  const about = e.startPrecision === "approximate" || e.endPrecision === "approximate";
  return `${about ? "about " : ""}${formatDuration(ms)}`;
}
