import { type LocalDate, localDateOf, localTimeOf } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { durationOf, type Episode, type Precision } from "../../episodes/domain/episode";
import type { Dose } from "../../medications/domain/medication";
import { type CustomOption, optionLabel, symptomLabel } from "../../options/domain/options";
import { auraTypeLabel, locationLabel, qualityLabel, warningSignLabel } from "../../episodes/domain/details";
import type { CheckIn } from "../../check-ins/domain/check-in";
import type { DateRange } from "../../insights/domain/ranges";
import type { Cell } from "./csv";

const oldestFirst = <T>(list: readonly T[], time: (item: T) => Date) =>
  list.toSorted((a, b) => time(a).getTime() - time(b).getTime());

/** Episodes that start in the range, as counted on Insights. Oldest first. */
export const episodesIn = (all: readonly Episode[], { from, to }: DateRange) =>
  oldestFirst(all.filter((e) => from <= e.startDate && e.startDate <= to), (e) => e.startAt);

/**
 * Episodes from before the range that reach into it, so their days are counted
 * here. One with no known end is left out: nothing says it reached this far.
 */
export const episodesFromBefore = (all: readonly Episode[], { from }: DateRange) =>
  oldestFirst(
    all.filter(
      (e) => e.startDate < from && (e.status === "ongoing" || (e.endDate !== null && e.endDate >= from)),
    ),
    (e) => e.startAt,
  );

export const dosesIn = (all: readonly Dose[], { from, to }: DateRange) =>
  oldestFirst(all.filter((d) => from <= d.takenDate && d.takenDate <= to), (d) => d.takenAt);

/** A date-only record holds a placeholder time, which must never be shown. */
const timeCell = (at: Date | null, precision: Precision | null, zone: string): Cell =>
  at && precision !== "dateOnly" ? localTimeOf(at, zone) : null;

/** The files are in the chosen language too. Dates and times stay as YYYY-MM-DD and HH:MM. */
export function episodeTable(
  text: Text,
  episodes: readonly Episode[],
  customOptions: readonly CustomOption[],
  includeNotes: boolean,
): Cell[][] {
  const { t } = text;
  const precision = (p: Precision) => t(`labels.precision.${p}`);
  const header = [
    t("episode.startDate"), t("episode.startTime"), t("csv.startPrecision"),
    t("episode.endDate"), t("episode.endTime"), t("csv.endPrecision"), t("csv.timeZone"),
    t("csv.status"), t("common.type"), t("csv.durationMinutes"), t("csv.severity"),
    t("episode.symptoms"), t("reports.dailyActivity"), t("episode.location"),
    t("episode.quality"), t("episode.aura"), t("episode.auraKind"),
    t("episode.warning"), t("episode.warningKind"), t("csv.warningFirst"), t("episode.triggers"),
    t("episode.relief"), ...(includeNotes ? [t("common.notes")] : []), t("csv.painUpdates"),
    ...(includeNotes ? [t("csv.updateNotes")] : []),
  ];
  const rows = episodes.map((e): Cell[] => {
    // With the date once it is not the day the episode started (D-70).
    const at = (time: Date) => {
      const date = localDateOf(time, e.timeZone);
      return `${date === e.startDate ? "" : `${date} `}${localTimeOf(time, e.timeZone)}`;
    };
    const duration = durationOf(e);
    const updates = e.updates.toSorted((a, b) => a.at.getTime() - b.at.getTime());
    return [
      e.startDate,
      timeCell(e.startAt, e.startPrecision, e.timeZone),
      precision(e.startPrecision),
      e.endDate,
      timeCell(e.endAt, e.endPrecision, e.timeZone),
      e.endPrecision && precision(e.endPrecision),
      e.timeZone,
      e.status === "ongoing" ? t("episode.ongoing") : t("csv.ended"),
      t(`labels.type.${e.type}`),
      duration === null ? null : Math.round(duration / 60_000),
      e.painPeak,
      e.symptomIds.map((id) => symptomLabel(text, id, customOptions)).join("; "),
      e.impact && t(`labels.impact.${e.impact}`),
      e.painLocationIds.map((id) => locationLabel(text, id)).join("; "),
      e.painQualityIds.map((id) => qualityLabel(text, id)).join("; "),
      e.aura && t(`labels.auraAnswer.${e.aura.present}`),
      e.aura?.typeIds.map((id) => auraTypeLabel(text, id)).join("; ") ?? "",
      e.warning && t(`labels.warningAnswer.${e.warning.present}`),
      e.warning?.signIds.map((id) => warningSignLabel(text, id)).join("; ") ?? "",
      e.warning?.lead ? t(`labels.warningLead.${e.warning.lead}`) : null,
      e.triggerIds.map((id) => optionLabel(text, "trigger", id, customOptions)).join("; "),
      reliefText(text, e, customOptions),
      ...(includeNotes ? [e.notes] : []),
      // Timed readings from the workspace (D-60), as "14:32 6", oldest first.
      updates
        .flatMap((u) => (u.pain === null ? [] : `${at(u.at)} ${u.pain}`))
        .join("; "),
      ...(includeNotes
        ? [updates.flatMap((u) => (u.note ? `${at(u.at)} ${u.note}` : [])).join("; ")]
        : []),
    ];
  });
  return [header, ...rows];
}

export function doseTable(
  text: Text,
  doses: readonly Dose[],
  episodes: readonly Episode[],
  includeNotes: boolean,
): Cell[][] {
  const starts = new Map<string, LocalDate>(episodes.map((e) => [e.id, e.startDate]));
  const { t } = text;
  const header = [
    t("common.date"), t("common.time"), t("csv.precision"), t("csv.timeZone"),
    t("medication.name"), t("medication.category"), t("medication.dose"), t("common.didItHelp"),
    ...(includeNotes ? [t("medication.sideEffects")] : []), t("csv.forEpisode"),
    ...(includeNotes ? [t("common.notes")] : []),
  ];
  const rows = doses.map((d): Cell[] => [
    d.takenDate,
    timeCell(d.takenAt, d.takenPrecision, d.timeZone),
    t(`labels.precision.${d.takenPrecision}`),
    d.timeZone,
    d.medicationName,
    t(`labels.category.${d.category}`),
    d.dose,
    d.effect && t(`labels.effect.${d.effect}`),
    // The person's own words too, so they go with the notes.
    ...(includeNotes ? [d.sideEffects] : []),
    (d.episodeId && starts.get(d.episodeId)) || null,
    ...(includeNotes ? [d.notes] : []),
  ]);
  return [header, ...rows];
}

/** "Rest (helped: Yes); Sleep" */
export const reliefText = (text: Text, e: Episode, customOptions: readonly CustomOption[]) =>
  e.reliefMethods
    .map((r) => {
      const name = optionLabel(text, "relief", r.id, customOptions);
      return r.helped
        ? text.t("reports.reliefHelped", { name, answer: text.t(`labels.helped.${r.helped}`) })
        : name;
    })
    .join("; ");

export const checkInsIn = (all: readonly CheckIn[], { from, to }: DateRange) =>
  all.filter((c) => from <= c.date && c.date <= to).toSorted((a, b) => a.date.localeCompare(b.date));

/** One row a day. Blanks are questions not answered. */
export function checkInTable(
  text: Text,
  checkIns: readonly CheckIn[],
  customOptions: readonly CustomOption[],
): Cell[][] {
  const customIds = [...new Set(checkIns.flatMap((c) => Object.keys(c.customFactors)))].sort();
  const { t } = text;
  const yesNo = (value: boolean | null) =>
    value === null ? null : value ? t("common.yes") : t("common.no");
  const scale = (name: string) => t("csv.outOfFive", { name });
  const header = [
    t("common.date"), t("labels.type.headache"), t("labels.type.migraine"),
    scale(t("csv.wellbeing")), scale(t("checkIn.question.sleep_quality")),
    scale(t("checkIn.question.stress")), scale(t("checkIn.question.hydration")),
    ...customIds.map((id) => scale(optionLabel(text, "check_in_factor", id, customOptions))),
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
