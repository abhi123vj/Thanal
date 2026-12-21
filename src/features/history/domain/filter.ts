import type { LocalDate } from "@/lib/dates";
import { getText, LOCALES, type Text } from "@/lib/i18n";
import { touchesRange } from "../../episodes/domain/days";
import { type Episode, type EpisodeType, severityBand } from "../../episodes/domain/episode";
import { type CustomOption, symptomLabel } from "../../options/domain/options";

export const SEVERITY_FILTERS = ["not_recorded", "no_pain", "mild", "moderate", "severe"] as const;
export type SeverityFilter = (typeof SEVERITY_FILTERS)[number];

export type Filters = {
  from: LocalDate | null;
  to: LocalDate | null;
  severity: SeverityFilter | null;
  type: EpisodeType | null;
  search: string;
};
export const NO_FILTERS: Filters = {
  from: null,
  to: null,
  severity: null,
  type: null,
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

/**
 * What can be searched in each episode, by ID. Built once per change to the
 * records. Symptoms are found by their name in either language.
 */
export function searchIndex(
  episodes: readonly Episode[],
  doses: readonly { episodeId: string | null; medicationName: string }[],
  custom: readonly CustomOption[],
): Map<string, string> {
  const medications = new Map<string, string[]>();
  for (const { episodeId, medicationName } of doses) {
    if (!episodeId) continue;
    const names = medications.get(episodeId);
    if (names) names.push(medicationName);
    else medications.set(episodeId, [medicationName]);
  }
  return new Map(
    episodes.map((e) => [
      e.id,
      normalize(
        [
          e.notes ?? "",
          ...e.symptomIds.flatMap((id) =>
            LOCALES.map((locale) => symptomLabel(getText(locale), id, custom)),
          ),
          ...(medications.get(e.id) ?? []),
        ].join("\n"),
      ),
    ]),
  );
}

/** Every filter must match, and every word searched for must appear somewhere. */
export function filterEpisodes(
  episodes: readonly Episode[],
  { from, to, severity, type, search }: Filters,
  index: ReadonlyMap<string, string>,
): Episode[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  return episodes.filter((e) => {
    if (type && e.type !== type) return false;
    if (severity && severityOf(e.painPeak) !== severity) return false;
    if (!touchesRange(e, from ?? "0000-01-01", to ?? "9999-12-31")) return false;
    const text = index.get(e.id) ?? "";
    return words.every((word) => text.includes(word));
  });
}

/** The filters in use, in words. Empty when there are none. */
export function describeFilters(
  { t, date }: Text,
  { from, to, severity, type, search }: Filters,
): string[] {
  return [
    type && t(`labels.type.${type}`),
    severity && t(`labels.severityFilter.${severity}`),
    from && t("history.fromDate", { date: date(from) }),
    to && t("history.toDate", { date: date(to) }),
    search.trim() && t("history.searched", { words: search.trim() }),
  ].filter((text): text is string => Boolean(text));
}
