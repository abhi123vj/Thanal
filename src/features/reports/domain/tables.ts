import { type LocalDate, localTimeOf } from "@/lib/dates";
import {
  durationOf, type Episode, IMPACT_LABELS, type Precision, TYPE_LABELS,
} from "../../episodes/domain/episode";
import { CATEGORY_LABELS, type Dose, EFFECT_LABELS } from "../../medications/domain/medication";
import { type CustomOption, symptomLabel } from "../../options/domain/symptoms";
import type { DateRange } from "../../insights/domain/ranges";
import type { Cell } from "./csv";

const PRECISION_LABELS: Record<Precision, string> = {
  exact: "Exact",
  approximate: "Approximate",
  dateOnly: "Date only",
};

const oldestFirst = <T>(list: readonly T[], time: (item: T) => Date) =>
  list.toSorted((a, b) => time(a).getTime() - time(b).getTime());

/** Episodes that start in the range, as counted on Insights. Oldest first. */
export const episodesIn = (all: readonly Episode[], { from, to }: DateRange) =>
  oldestFirst(all.filter((e) => from <= e.startDate && e.startDate <= to), (e) => e.startAt);

export const dosesIn = (all: readonly Dose[], { from, to }: DateRange) =>
  oldestFirst(all.filter((d) => from <= d.takenDate && d.takenDate <= to), (d) => d.takenAt);

/** A date-only record holds a placeholder time, which must never be shown. */
const timeCell = (at: Date | null, precision: Precision | null, zone: string): Cell =>
  at && precision !== "dateOnly" ? localTimeOf(at, zone) : null;

export function episodeTable(
  episodes: readonly Episode[],
  customOptions: readonly CustomOption[],
  includeNotes: boolean,
): Cell[][] {
  const header = [
    "Start date", "Start time", "Start precision", "End date", "End time", "End precision",
    "Time zone", "Status", "Type", "Duration (minutes)", "Severity (0-10)", "Symptoms",
    "Daily activity", ...(includeNotes ? ["Notes"] : []),
  ];
  const rows = episodes.map((e): Cell[] => {
    const duration = durationOf(e);
    return [
      e.startDate,
      timeCell(e.startAt, e.startPrecision, e.timeZone),
      PRECISION_LABELS[e.startPrecision],
      e.endDate,
      timeCell(e.endAt, e.endPrecision, e.timeZone),
      e.endPrecision && PRECISION_LABELS[e.endPrecision],
      e.timeZone,
      e.status === "ongoing" ? "Ongoing" : "Ended",
      TYPE_LABELS[e.type],
      duration === null ? null : Math.round(duration / 60_000),
      e.painPeak,
      e.symptomIds.map((id) => symptomLabel(id, customOptions)).join("; "),
      e.impact && IMPACT_LABELS[e.impact],
      ...(includeNotes ? [e.notes] : []),
    ];
  });
  return [header, ...rows];
}

export function doseTable(
  doses: readonly Dose[],
  episodes: readonly Episode[],
  includeNotes: boolean,
): Cell[][] {
  const starts = new Map<string, LocalDate>(episodes.map((e) => [e.id, e.startDate]));
  const header = [
    "Date", "Time", "Precision", "Time zone", "Medication", "Category", "Dose",
    "Did it help?", "For episode started", ...(includeNotes ? ["Notes"] : []),
  ];
  const rows = doses.map((d): Cell[] => [
    d.takenDate,
    timeCell(d.takenAt, d.takenPrecision, d.timeZone),
    PRECISION_LABELS[d.takenPrecision],
    d.timeZone,
    d.medicationName,
    CATEGORY_LABELS[d.category],
    d.dose,
    d.effect && EFFECT_LABELS[d.effect],
    (d.episodeId && starts.get(d.episodeId)) || null,
    ...(includeNotes ? [d.notes] : []),
  ]);
  return [header, ...rows];
}
