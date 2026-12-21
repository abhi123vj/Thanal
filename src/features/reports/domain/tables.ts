import { type LocalDate, localTimeOf } from "@/lib/dates";
import {
  durationOf, type Episode, IMPACT_LABELS, type Precision, TYPE_LABELS,
} from "../../episodes/domain/episode";
import { CATEGORY_LABELS, type Dose, EFFECT_LABELS } from "../../medications/domain/medication";
import { type CustomOption, optionLabel, symptomLabel } from "../../options/domain/options";
import {
  AURA_ANSWER_LABELS, auraTypeLabel, HELPED_LABELS, locationLabel, qualityLabel,
} from "../../episodes/domain/details";
import type { CheckIn } from "../../check-ins/domain/check-in";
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
    "Daily activity", "Pain location", "What the pain was like", "Aura", "Kind of aura",
    "Possible triggers", "Other relief", ...(includeNotes ? ["Notes"] : []),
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
      e.painLocationIds.map(locationLabel).join("; "),
      e.painQualityIds.map(qualityLabel).join("; "),
      e.aura && AURA_ANSWER_LABELS[e.aura.present],
      e.aura?.typeIds.map(auraTypeLabel).join("; ") ?? "",
      e.triggerIds.map((id) => optionLabel("trigger", id, customOptions)).join("; "),
      reliefText(e, customOptions),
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
    "Did it help?", "Side effects", "For episode started", ...(includeNotes ? ["Notes"] : []),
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
    d.sideEffects,
    (d.episodeId && starts.get(d.episodeId)) || null,
    ...(includeNotes ? [d.notes] : []),
  ]);
  return [header, ...rows];
}

/** "Rest (helped: Yes); Sleep" */
export const reliefText = (e: Episode, customOptions: readonly CustomOption[]) =>
  e.reliefMethods
    .map(
      (r) =>
        `${optionLabel("relief", r.id, customOptions)}${
          r.helped ? ` (helped: ${HELPED_LABELS[r.helped]})` : ""
        }`,
    )
    .join("; ");

export const checkInsIn = (all: readonly CheckIn[], { from, to }: DateRange) =>
  all.filter((c) => from <= c.date && c.date <= to).toSorted((a, b) => a.date.localeCompare(b.date));

/** One row a day. Blanks are questions not answered. */
export function checkInTable(
  checkIns: readonly CheckIn[],
  customOptions: readonly CustomOption[],
): Cell[][] {
  const customIds = [...new Set(checkIns.flatMap((c) => Object.keys(c.customFactors)))].sort();
  const yesNo = (value: boolean | null) => (value === null ? null : value ? "Yes" : "No");
  const header = [
    "Date", "Headache", "Migraine", "Wellbeing (1-5)", "Sleep quality (1-5)", "Stress (1-5)",
    "Drinking (1-5)",
    ...customIds.map((id) => `${optionLabel("check_in_factor", id, customOptions)} (1-5)`),
  ];
  const rows = checkIns.map((c): Cell[] => [
    c.date,
    yesNo(c.hadHeadache),
    yesNo(c.hadMigraine),
    c.wellbeing,
    c.sleepQuality,
    c.stress,
    c.hydration,
    ...customIds.map((id) => c.customFactors[id] ?? null),
  ]);
  return [header, ...rows];
}
