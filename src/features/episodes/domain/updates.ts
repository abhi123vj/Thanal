import { localDateOf } from "@/lib/dates";
import type { Episode, EpisodeFields, EpisodeUpdate } from "./episode";
import { MAX_UPDATES } from "./episode";

/**
 * Updates to an ongoing episode (v1.5, D-60). Each one says how it was at one
 * moment; a new one never changes an earlier one. The episode's own fields
 * stay the summary that History, Insights and Reports read:
 *
 * - `painPeak` rises with a higher update and never falls by itself, so a
 *   worst pain entered by hand is not lost. Only removing or lowering the
 *   update that set it brings it down, to the highest one left.
 * - Symptoms and places noted in an update are added to the episode's.
 */

type Changes = Pick<EpisodeFields, "updates" | "painPeak" | "symptomIds" | "painLocationIds">;
type Summary = Pick<EpisodeFields, "updates" | "painPeak" | "symptomIds" | "painLocationIds">;

/** Taps this close together belong to one update. */
export const SAME_UPDATE_MS = 5 * 60_000;

export const isEmptyUpdate = (u: EpisodeUpdate) =>
  u.pain === null && u.symptomIds.length === 0 && u.painLocationIds.length === 0 && !u.note;

export const byTime = (a: { at: Date }, b: { at: Date }) => a.at.getTime() - b.at.getTime();

/** The highest pain noted in any update. null when none has a pain. */
export const highestNoted = (updates: readonly EpisodeUpdate[]) =>
  updates.reduce<number | null>(
    (max, u) => (u.pain === null ? max : max === null ? u.pain : Math.max(max, u.pain)),
    null,
  );

/**
 * The worst pain can never be below a pain that was noted (D-70). Records from
 * before this rule may break it, so it is applied whenever records are read.
 */
export function withTrueWorst<E extends Pick<EpisodeFields, "updates" | "painPeak">>(episode: E): E {
  const noted = highestNoted(episode.updates);
  return noted === null || (episode.painPeak !== null && episode.painPeak >= noted)
    ? episode
    : { ...episode, painPeak: noted };
}

type End = Pick<EpisodeFields, "endAt" | "endDate" | "endPrecision" | "timeZone">;

/** Whether something was noted, or taken, after the time the episode ended. */
export function isAfterEnd(at: Date, end: End, dateOnly = false): boolean {
  if (!end.endDate) return false;
  return dateOnly || !end.endAt || end.endPrecision === "dateOnly"
    ? localDateOf(at, end.timeZone) > end.endDate
    : // An end that was typed is only to the minute.
      at.getTime() - end.endAt.getTime() >= 60_000;
}

/** The end and what was recorded cannot both be right. */
export const hasEntriesAfterEnd = (
  episode: Pick<EpisodeFields, "updates"> & End,
  doses: readonly { takenAt: Date; takenPrecision: string; category: string }[],
): boolean =>
  episode.updates.some((u) => isAfterEnd(u.at, episode)) ||
  doses.some(
    (d) =>
      d.category !== "preventive" &&
      isAfterEnd(d.takenAt, episode, d.takenPrecision === "dateOnly"),
  );

const union = (a: readonly string[], b: readonly string[]) => [...new Set([...a, ...b])];

/** The peak after `before` became `after` (either may be absent). */
function nextPeak(
  peak: number | null,
  before: EpisodeUpdate | undefined,
  after: EpisodeUpdate | undefined,
  others: readonly EpisodeUpdate[],
): number | null {
  const was = before?.pain ?? null;
  const now = after?.pain ?? null;
  // The peak came from the update that changed, and nothing else holds it.
  const cameFromIt =
    was !== null && peak === was && !others.some((u) => u.pain !== null && u.pain >= was);
  if (cameFromIt) {
    return highestNoted(after ? [...others, after] : others);
  }
  if (now === null) return peak;
  return peak === null ? now : Math.max(peak, now);
}

/**
 * Puts `update` in place of the one with its ID, or adds it. An update left
 * with nothing in it is removed. Returns the fields to save.
 */
export function putUpdate(episode: Summary, update: EpisodeUpdate): Changes {
  const before = episode.updates.find((u) => u.id === update.id);
  const others = episode.updates.filter((u) => u.id !== update.id);
  const after = isEmptyUpdate(update) ? undefined : update;
  if (!before && after && others.length >= MAX_UPDATES) {
    throw new Error("Too many updates for one episode.");
  }
  const updates = (after ? [...others, after] : others).sort(byTime);
  const symptomIds = after ? union(episode.symptomIds, after.symptomIds) : episode.symptomIds;
  const painLocationIds = after
    ? union(episode.painLocationIds, after.painLocationIds)
    : episode.painLocationIds;
  return {
    updates,
    painPeak: nextPeak(episode.painPeak, before, after, others),
    symptomIds,
    painLocationIds,
  };
}

/**
 * Removes one update, with the symptoms and places that only it added. An
 * update lists only what was new when it was made, so nothing else is lost.
 */
export function removeUpdate(episode: Summary, id: string): Changes {
  const before = episode.updates.find((u) => u.id === id);
  const others = episode.updates.filter((u) => u.id !== id);
  const without = (field: "symptomIds" | "painLocationIds") =>
    episode[field].filter(
      (item) => !before?.[field].includes(item) || others.some((u) => u[field].includes(item)),
    );
  return {
    updates: others,
    painPeak: before ? nextPeak(episode.painPeak, before, undefined, others) : episode.painPeak,
    symptomIds: without("symptomIds"),
    painLocationIds: without("painLocationIds"),
  };
}

export const emptyUpdate = (id: string, at: Date): EpisodeUpdate => ({
  id, at, pain: null, symptomIds: [], painLocationIds: [], note: null,
});

/** The most recent pain noted, for "Last noted: 6 at 14:32". */
export function lastPain(episode: Pick<EpisodeFields, "updates">): EpisodeUpdate | null {
  return [...episode.updates].sort(byTime).findLast((u) => u.pain !== null) ?? null;
}

/**
 * What the user chose in their previous episode, to offer and never to assume.
 * Empty lists when there is nothing to offer.
 */
export function previousChoices(episodes: readonly Episode[], current: Episode) {
  const earlier = episodes.filter(
    (e) => e.id !== current.id && e.startAt.getTime() <= current.startAt.getTime(),
  );
  const latest = (pick: (e: Episode) => readonly string[]) =>
    [...earlier]
      .sort((a, b) => b.startAt.getTime() - a.startAt.getTime())
      .map(pick)
      .find((ids) => ids.length > 0) ?? [];
  return {
    painLocationIds: latest((e) => e.painLocationIds),
    symptomIds: latest((e) => e.symptomIds),
  };
}

export type TimelineEntry =
  | { kind: "start"; at: Date; id: "start" }
  | { kind: "update"; at: Date; id: string; update: EpisodeUpdate }
  | { kind: "dose"; at: Date; id: string }
  | { kind: "end"; at: Date; id: "end" };

/**
 * Everything with a time, oldest first. Times known only by date are left out
 * of the order but not lost: they are on the episode and the dose.
 */
export function timelineOf(
  episode: EpisodeFields,
  doses: readonly { id: string; takenAt: Date; takenPrecision: string }[],
): TimelineEntry[] {
  const entries: TimelineEntry[] = [];
  if (episode.startPrecision !== "dateOnly") {
    entries.push({ kind: "start", at: episode.startAt, id: "start" });
  }
  for (const update of episode.updates) entries.push({ kind: "update", at: update.at, id: update.id, update });
  for (const dose of doses) {
    if (dose.takenPrecision !== "dateOnly") entries.push({ kind: "dose", at: dose.takenAt, id: dose.id });
  }
  if (episode.endAt && episode.endPrecision !== "dateOnly") {
    entries.push({ kind: "end", at: episode.endAt, id: "end" });
  }
  // A stable order for equal times: start, then as listed, then end.
  const rank = (e: TimelineEntry) => (e.kind === "start" ? 0 : e.kind === "end" ? 2 : 1);
  return entries.sort((a, b) => a.at.getTime() - b.at.getTime() || rank(a) - rank(b));
}

/** The last pain noted before this update, or null. Lets the timeline say "down from 7". */
export function painBefore(updates: readonly EpisodeUpdate[], id: string): number | null {
  const sorted = [...updates].sort(byTime);
  const index = sorted.findIndex((u) => u.id === id);
  return sorted.slice(0, Math.max(0, index)).findLast((u) => u.pain !== null)?.pain ?? null;
}

export type Untimed = {
  start: boolean;
  /** "date": the day it ended is known. "unknown": not even that. */
  end: "date" | "unknown" | null;
  /** Set on the episode itself, not in any update. */
  painPeak: number | null;
  symptomIds: string[];
  painLocationIds: string[];
  doseIds: string[];
};

/**
 * What was recorded without a time. The timeline lists it separately, because
 * giving it a place in the order would be inventing one.
 */
export function untimedOf(
  episode: EpisodeFields,
  doses: readonly { id: string; takenPrecision: string }[],
): Untimed {
  const { updates } = episode;
  const noted = (pick: (u: EpisodeUpdate) => readonly string[]) => new Set(updates.flatMap(pick));
  const symptoms = noted((u) => u.symptomIds);
  const places = noted((u) => u.painLocationIds);
  return {
    start: episode.startPrecision === "dateOnly",
    end: episode.status === "ongoing" || episode.endAt ? null : episode.endDate ? "date" : "unknown",
    painPeak: updates.some((u) => u.pain === episode.painPeak) ? null : episode.painPeak,
    symptomIds: episode.symptomIds.filter((id) => !symptoms.has(id)),
    painLocationIds: episode.painLocationIds.filter((id) => !places.has(id)),
    doseIds: doses.filter((d) => d.takenPrecision === "dateOnly").map((d) => d.id),
  };
}
