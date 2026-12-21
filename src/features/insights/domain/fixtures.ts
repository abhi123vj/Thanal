import {
  type Episode, type EpisodeFields, ENDED_UNKNOWN, endedOn, newEpisode, startedOn, STILL_GOING,
} from "../../episodes/domain/episode";
import type { Dose } from "../../medications/domain/medication";

/** Test data. "Today" is 21 December 2026. */
export const ZONE = "Asia/Kolkata";
export const TODAY = "2026-12-21";

type When = readonly [date: string, time?: string, precision?: "exact" | "approximate"];

export function episode(
  id: string,
  start: When,
  end: When | "ongoing" | "unknown",
  rest: Partial<EpisodeFields> = {},
): Episode {
  return {
    ...newEpisode(new Date("2026-01-01T00:00:00Z"), ZONE),
    ...startedOn(start[0], start[1] ?? null, ZONE, start[2]),
    ...(end === "ongoing"
      ? STILL_GOING
      : end === "unknown"
        ? ENDED_UNKNOWN
        : endedOn(end[0], end[1] ?? null, ZONE, end[2])),
    ...rest,
    id,
  };
}

export function dose(id: string, taken: When, rest: Partial<Dose> = {}): Dose {
  const { startAt, startPrecision, startDate } = startedOn(taken[0], taken[1] ?? null, ZONE, taken[2]);
  return {
    id,
    medicationId: "m1",
    medicationName: "Sumatriptan",
    category: "acute",
    dose: "50 mg",
    takenAt: startAt,
    takenPrecision: startPrecision,
    takenDate: startDate,
    timeZone: ZONE,
    episodeId: null,
    effect: null,
    notes: null,
    sideEffects: null,
    ...rest,
  };
}

/** Expected results for 1 October to 21 December are worked out in stats.test.ts. */
export const EPISODES: Episode[] = [
  episode("A", ["2026-09-30", "22:00"], ["2026-10-01", "06:00"], { painPeak: 9 }),
  episode("B", ["2026-10-05", "10:00"], ["2026-10-05", "14:00"], {
    painPeak: 6, symptomIds: ["nausea", "light_sensitivity"], impact: "in_bed",
  }),
  episode("C", ["2026-10-05", "20:00"], ["2026-10-05", "22:00"], {
    type: "headache", painPeak: 0, impact: "normal",
  }),
  episode("D", ["2026-10-31", "22:00", "approximate"], ["2026-11-01", "06:00"], {
    painPeak: 8, symptomIds: ["nausea"], impact: "in_bed",
  }),
  episode("E", ["2026-11-10"], ["2026-11-12"], { type: "headache" }),
  episode("F", ["2026-11-20", "09:00"], "unknown", { symptomIds: ["fatigue", "nausea"] }),
  episode("G", ["2026-12-01", "08:00"], ["2026-12-01", "09:30"], { type: "unsure" }),
  episode("I", ["2026-12-03"], ["2026-12-03", "18:00"]),
  episode("H", ["2026-12-19", "23:00"], "ongoing", { painPeak: 5 }),
];

export const DOSES: Dose[] = [
  dose("1", ["2026-09-30", "23:00"], { effect: "good" }),
  dose("2", ["2026-10-05", "10:30"], { effect: "good", episodeId: "B" }),
  dose("3", ["2026-10-05", "13:00"], { effect: "some", episodeId: "B" }),
  dose("4", ["2026-10-31", "22:30"]),
  dose("5", ["2026-10-31"], { medicationId: "m2", medicationName: "Ibuprofen", dose: null, effect: "none" }),
  dose("6", ["2026-12-19", "23:30"], { effect: "good" }),
];
