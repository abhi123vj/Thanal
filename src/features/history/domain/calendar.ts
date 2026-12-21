import {
  addDays, eachDay, endOfMonth, type LocalDate, type LocalMonth, monthOf, startOfMonth, toInstant,
  weekdayOf,
} from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import {
  countDays, countedDays, coveredMs, lastCountedDay, type ReportedDay, touchesRange,
} from "../../episodes/domain/days";
import type { EpisodeFields } from "../../episodes/domain/episode";

type Dated = Pick<EpisodeFields, "type" | "status" | "startDate" | "endDate">;
type Times = Pick<
  EpisodeFields,
  "startAt" | "startPrecision" | "endAt" | "endPrecision" | "timeZone"
>;
type Marked = Dated & Pick<EpisodeFields, "painPeak"> & Partial<Times>;
type Taken = { takenDate: LocalDate };

export type CalendarDay = {
  date: LocalDate;
  /** An episode of any other type is marked as "other headache" (D-06). */
  mark: "migraine" | "headache" | null;
  /** Both when a migraine and another headache touch the same day. */
  kind: "migraine" | "headache" | "both" | null;
  /** Episodes counted for this day, never updates within them. */
  episodeCount: number;
  migraineCount: number;
  doseCount: number;
  /** The highest recorded by its episodes. null when none has one. */
  severity: number | null;
  /** Time inside this day, of episodes with both times known. null when there is none. */
  recordedMs: number | null;
  selectable: boolean;
  /** "20 December, migraine, 2 episodes, highest severity 7" */
  label: string;
};

/** Mild, moderate or severe, as 1 to 3 bars. 0 is no pain. */
export const severityLevel = (value: number) => (value === 0 ? 0 : value <= 3 ? 1 : value <= 6 ? 2 : 3);

export const episodesOn = <E extends Dated>(episodes: readonly E[], date: LocalDate): E[] =>
  episodes.filter((e) => touchesRange(e, date, date));

/** Weeks from Monday to Sunday. null fills the days of other months. */
export function buildMonth(
  text: Text,
  month: LocalMonth,
  episodes: readonly Marked[],
  doses: readonly Taken[],
  lastDay: LocalDate,
  checkIns: readonly ReportedDay[] = [],
): (CalendarDay | null)[][] {
  const from = startOfMonth(month);
  const to = endOfMonth(month);
  const touching = episodes.filter((e) => touchesRange(e, from, to));
  // D-41: a check-in that says yes marks its day too.
  const { migraine, headache } = countDays(touching, from, to, checkIns);
  const others = countDays(
    touching.filter((e) => e.type !== "migraine"),
    from,
    to,
    checkIns.filter((c) => c.hadHeadache && !c.hadMigraine),
  ).headache;
  const checkedIn = new Set(checkIns.map((c) => c.date));
  const episodeCounts = tally(touching.flatMap((e) => countedDays(e, from, to)));
  const migraineCounts = tally(
    touching.filter((e) => e.type === "migraine").flatMap((e) => countedDays(e, from, to)),
  );
  const severities = new Map<LocalDate, number>();
  for (const e of touching) {
    if (e.painPeak === null) continue;
    for (const day of countedDays(e, from, to)) {
      severities.set(day, Math.max(e.painPeak, severities.get(day) ?? 0));
    }
  }
  const spans = new Map<LocalDate, [number, number][]>();
  for (const e of touching) {
    for (const [day, span] of spansByDay(e, from, to)) {
      spans.set(day, [...(spans.get(day) ?? []), span]);
    }
  }
  const doseCounts = tally(doses.map((d) => d.takenDate));

  const { t } = text;
  const cells: (CalendarDay | null)[] = Array(weekdayOf(from)).fill(null);
  for (const date of eachDay(from, to)) {
    const episodeCount = episodeCounts.get(date) ?? 0;
    const severity = severities.get(date) ?? null;
    const recordedMs = coveredMs(spans.get(date) ?? []) || null;
    const doseCount = doseCounts.get(date) ?? 0;
    const migraineCount = migraineCounts.get(date) ?? 0;
    const kind = migraine.has(date)
      ? others.has(date) ? "both" : "migraine"
      : others.has(date) ? "other" : null;
    const parts = [
      // The year is in the month heading.
      text.dayMonth(date),
      kind && t(`history.day.${kind}`),
      episodeCount > 0 && t("units.episodes", { count: episodeCount }),
      kind === "both" &&
        migraineCount > 0 &&
        episodeCount > migraineCount &&
        t("history.day.split", { migraine: migraineCount, other: episodeCount - migraineCount }),
      severity !== null &&
        (severity === 0 ? t("history.day.noPain") : t("history.day.highest", { value: severity })),
      recordedMs !== null && t("history.day.recorded", { duration: text.duration(recordedMs) }),
      episodeCount === 0 &&
        t(doseCount > 0 || checkedIn.has(date) ? "history.day.noEpisodes" : "history.day.nothing"),
      doseCount > 0 && t("units.doses", { count: doseCount }),
      checkedIn.has(date) && t("history.day.checkedIn"),
    ];
    cells.push({
      date,
      mark: migraine.has(date) ? "migraine" : headache.has(date) ? "headache" : null,
      kind: kind === "both" ? "both" : kind === "other" ? "headache" : kind,
      episodeCount,
      migraineCount,
      doseCount,
      severity,
      recordedMs,
      selectable: date <= lastDay,
      label: parts.filter(Boolean).join(", "),
    });
  }
  while (cells.length % 7 > 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** The part of an episode in each of its days, in its own time zone. */
function spansByDay(
  e: Marked,
  from: LocalDate,
  to: LocalDate,
): (readonly [LocalDate, [number, number]])[] {
  const { startAt, endAt, timeZone } = e;
  if (!startAt || !endAt || !timeZone) return [];
  if (e.startPrecision === "dateOnly" || e.endPrecision === "dateOnly") return [];
  return countedDays(e, from, to).map((day) => [
    day,
    [
      Math.max(startAt.getTime(), toInstant(day, "00:00", timeZone).getTime()),
      Math.min(endAt.getTime(), toInstant(addDays(day, 1), "00:00", timeZone).getTime()),
    ],
  ]);
}

function tally(dates: readonly LocalDate[]): Map<LocalDate, number> {
  const counts = new Map<LocalDate, number>();
  for (const date of dates) counts.set(date, (counts.get(date) ?? 0) + 1);
  return counts;
}

/**
 * The last day that can be selected. It is today, unless a record made in a
 * time zone further ahead already has tomorrow's date.
 */
export function lastCalendarDay(
  today: LocalDate,
  episodes: readonly Dated[],
  doses: readonly Taken[],
  checkIns: readonly { date: LocalDate }[] = [],
): LocalDate {
  let last = today;
  for (const { startDate } of episodes) if (startDate > last) last = startDate;
  for (const { takenDate } of doses) if (takenDate > last) last = takenDate;
  for (const { date } of checkIns) if (date > last) last = date;
  return last;
}

/**
 * Whether to explain that an open episode is marked on its start day only: one
 * started this month, or is still going on after starting earlier.
 */
export const hasOpenEpisode = (episodes: readonly Dated[], month: LocalMonth) =>
  episodes.some(
    (e) =>
      (monthOf(e.startDate) === month && !e.endDate) ||
      (e.status === "ongoing" && monthOf(e.startDate) < month),
  );

/** Whether to explain that an episode over several days has only one severity. */
export const hasSpreadSeverity = (episodes: readonly Marked[], month: LocalMonth) =>
  episodes.some(
    (e) =>
      e.painPeak !== null && countedDays(e, startOfMonth(month), endOfMonth(month)).length > 0 &&
      lastCountedDay(e) !== e.startDate,
  );
