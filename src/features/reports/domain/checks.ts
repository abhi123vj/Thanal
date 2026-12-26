import { durationOf, type Episode, LONG_EPISODE_MS } from "../../episodes/domain/episode";
import { askedAbout } from "../../episodes/domain/home";
import { hasEntriesAfterEnd } from "../../episodes/domain/updates";
import type { DateRange } from "../../insights/domain/ranges";
import { medicationStats } from "../../insights/domain/stats";
import type { Dose } from "../../medications/domain/medication";
import { episodesFromBefore, episodesIn } from "./tables";

export const EPISODE_CHECKS = [
  "afterEnd", "open", "long", "noEnd", "noWorst", "unanswered", "aura",
] as const;
export type EpisodeCheck = (typeof EPISODE_CHECKS)[number];
export type Checks = {
  /** Only those that found something, the likely mistakes first. */
  episodes: { check: EpisodeCheck; episodes: Episode[] }[];
  /** Medications logged under more than one category. */
  medications: string[];
};

/**
 * What the person may want to put right before a report is shared (D-70). Only
 * what their own records contradict or lack: nothing is judged or changed.
 */
export function reportChecks(
  { episodes, doses }: { episodes: readonly Episode[]; doses: readonly Dose[] },
  range: DateRange,
): Checks {
  const listed = [...episodesFromBefore(episodes, range), ...episodesIn(episodes, range)];
  const own = (e: Episode) => doses.filter((d) => d.episodeId === e.id);
  const found: Record<EpisodeCheck, (e: Episode) => boolean> = {
    afterEnd: (e) => hasEntriesAfterEnd(e, own(e)),
    open: (e) => e.status === "ongoing",
    long: (e) => (durationOf(e) ?? 0) > LONG_EPISODE_MS,
    noEnd: (e) => e.status === "ended" && !e.endDate,
    noWorst: (e) => e.painPeak === null,
    unanswered: (e) => askedAbout(doses, e.id).some((d) => d.effect === null),
    // Seeing flashes and "no aura" are both answers, but seldom both meant.
    aura: (e) => e.aura?.present === "no" && (e.warning?.signIds.includes("flashes") ?? false),
  };
  return {
    episodes: EPISODE_CHECKS.map((check) => ({
      check,
      episodes: listed.filter(found[check]),
    })).filter((c) => c.episodes.length > 0),
    medications: medicationStats(doses, range)
      .medications.filter((m) => m.categories.length > 1)
      .map((m) => m.name),
  };
}
