import type { LocalDate } from "@/lib/dates";
import { getText, LOCALES, type Text } from "@/lib/i18n";
import { touchesRange } from "../../episodes/domain/days";
import { durationOf, type Episode, type EpisodeType, severityBand } from "../../episodes/domain/episode";
import { type CustomOption, symptomLabel } from "../../options/domain/options";

export const SEVERITY_FILTERS = ["not_recorded", "no_pain", "mild", "moderate", "severe"] as const;
export type SeverityFilter = (typeof SEVERITY_FILTERS)[number];

export const STATUS_FILTERS = ["ongoing", "ended"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const SORTS = ["newest", "oldest", "longest", "severest"] as const;
export type Sort = (typeof SORTS)[number];

export type Filters = {
  from: LocalDate | null;
  to: LocalDate | null;
  severity: SeverityFilter | null;
  type: EpisodeType | null;
  status: StatusFilter | null;
  /** A name as logged with a dose that is linked to the episode. */
  medication: string | null;
  symptom: string | null;
  search: string;
};
export const NO_FILTERS: Filters = {
  from: null,
  to: null,
  severity: null,
  type: null,
  status: null,
  medication: null,
  symptom: null,
  search: "",
};

function severityOf(painPeak: number | null): SeverityFilter {
  if (painPeak === null) return "not_recorded";
  const band = severityBand(painPeak);
  return band === "none" ? "no_pain" : band;
}

/** Some keyboards type these Malayalam letters as one character, others as three. */
const CHILLU = new Map([
  ["ണ്\u200D", "ൺ"],
  ["ന്\u200D", "ൻ"],
  ["ര്\u200D", "ർ"],
  ["ല്\u200D", "ൽ"],
  ["ള്\u200D", "ൾ"],
]);

/** The same text for spellings that look the same: case, accents, joiners. */
export function normalize(text: string): string {
  return text
    .replace(/[ണനരലള]്\u200D/g, (letter) => CHILLU.get(letter) ?? letter)
    .replace(/[\u200B-\u200D]/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036F]/g, "")
    .toLowerCase();
}

type Linked = { episodeId: string | null; medicationName: string };

/** The doses linked to each episode, in the order given. */
export function dosesByEpisode<D extends Linked>(doses: readonly D[]): Map<string, D[]> {
  const byEpisode = new Map<string, D[]>();
  for (const dose of doses) {
    if (!dose.episodeId) continue;
    const own = byEpisode.get(dose.episodeId);
    if (own) own.push(dose);
    else byEpisode.set(dose.episodeId, [dose]);
  }
  return byEpisode;
}

/**
 * What can be searched in each episode, by ID. Built once per change to the
 * records. Symptoms are found by their name in either language.
 */
export function searchIndex(
  episodes: readonly Episode[],
  linked: ReadonlyMap<string, readonly Linked[]>,
  custom: readonly CustomOption[],
): Map<string, string> {
  return new Map(
    episodes.map((e) => [
      e.id,
      normalize(
        [
          e.notes ?? "",
          ...e.symptomIds.flatMap((id) =>
            LOCALES.map((locale) => symptomLabel(getText(locale), id, custom)),
          ),
          ...(linked.get(e.id) ?? []).map((d) => d.medicationName),
        ].join("\n"),
      ),
    ]),
  );
}

/** Every filter must match, and every word searched for must appear somewhere. */
export function filterEpisodes(
  episodes: readonly Episode[],
  { from, to, severity, type, status, medication, symptom, search }: Filters,
  index: ReadonlyMap<string, string>,
  linked: ReadonlyMap<string, readonly Linked[]> = new Map(),
): Episode[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  return episodes.filter((e) => {
    if (type && e.type !== type) return false;
    if (status && e.status !== status) return false;
    if (symptom && !e.symptomIds.includes(symptom)) return false;
    if (medication && !linked.get(e.id)?.some((d) => d.medicationName === medication)) return false;
    if (severity && severityOf(e.painPeak) !== severity) return false;
    if (!touchesRange(e, from ?? "0000-01-01", to ?? "9999-12-31")) return false;
    const text = index.get(e.id) ?? "";
    return words.every((word) => text.includes(word));
  });
}

/**
 * Sorts a list that is newest first. Episodes without the value sorted by come
 * last, still newest first: an unknown length is not a short one.
 */
export function sortEpisodes(newestFirst: readonly Episode[], sort: Sort): Episode[] {
  if (sort === "newest") return [...newestFirst];
  if (sort === "oldest") return newestFirst.toReversed();
  const valueOf = sort === "longest" ? durationOf : (e: Episode) => e.painPeak;
  return newestFirst.toSorted((a, b) => (valueOf(b) ?? -1) - (valueOf(a) ?? -1));
}

/** The filters in use, in words, each with its name so that it can be removed. */
export function describeFilters(
  text: Text,
  { from, to, severity, type, status, medication, symptom, search }: Filters,
  custom: readonly CustomOption[] = [],
): { filter: keyof Filters; words: string }[] {
  const { t, date } = text;
  const all: { filter: keyof Filters; words: string | null | "" }[] = [
    { filter: "type", words: type && t(`labels.type.${type}`) },
    { filter: "status", words: status && t(`history.status.${status}`) },
    { filter: "severity", words: severity && t(`labels.severityFilter.${severity}`) },
    { filter: "medication", words: medication },
    { filter: "symptom", words: symptom && symptomLabel(text, symptom, custom) },
    { filter: "from", words: from && t("history.fromDate", { date: date(from) }) },
    { filter: "to", words: to && t("history.toDate", { date: date(to) }) },
    { filter: "search", words: search.trim() && t("history.searched", { words: search.trim() }) },
  ];
  return all.flatMap(({ filter, words }) => (words ? [{ filter, words }] : []));
}
