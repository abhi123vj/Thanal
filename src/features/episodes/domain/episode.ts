import { z } from "zod";
import {
  isLocalDate,
  isTimeZone,
  type LocalDate,
  localDateOf,
  type LocalTime,
  toInstant,
} from "@/lib/dates";
import {
  AURA_ANSWERS,
  HELPED,
  MAX_AURA_TYPES,
  MAX_LOCATIONS,
  MAX_QUALITIES,
  MAX_RELIEF,
  MAX_TRIGGERS,
} from "./details";

export const EPISODE_TYPES = ["migraine", "headache", "unsure"] as const;
export const PRECISIONS = ["exact", "approximate", "dateOnly"] as const;
export const IMPACTS = ["normal", "reduced", "mostly_stopped", "in_bed"] as const;
export const MAX_NOTES = 2000;
export const MAX_SYMPTOMS = 50;
/** Longer than this, the app asks whether the episode is still going on. */
export const LONG_EPISODE_MS = 72 * 3_600_000;

export type EpisodeType = (typeof EPISODE_TYPES)[number];
export type Precision = (typeof PRECISIONS)[number];
export type Impact = (typeof IMPACTS)[number];

export const TYPE_LABELS: Record<EpisodeType, string> = {
  migraine: "Migraine",
  headache: "Headache",
  unsure: "Not sure",
};
export const IMPACT_LABELS: Record<Impact, string> = {
  normal: "Carried on as normal",
  reduced: "Did less than usual",
  mostly_stopped: "Stopped most things",
  in_bed: "Stayed in bed",
};

const localDate = z.string().refine(isLocalDate, "Choose a valid date.");
const optionId = z.string().min(1).max(64);
const ids = (max: number) => z.array(optionId).max(max);

/** EP-13. null is "not recorded". Types are only kept when there was an aura. */
export const auraSchema = z
  .object({ present: z.enum(AURA_ANSWERS), typeIds: ids(MAX_AURA_TYPES) })
  .nullable();
export type Aura = z.infer<typeof auraSchema>;

/** EP-14. Each method once, with the answer to "Did it help?" */
export const reliefSchema = z
  .array(z.object({ id: optionId, helped: z.enum(HELPED).nullable() }))
  .max(MAX_RELIEF);
export type Relief = z.infer<typeof reliefSchema>[number];

const fields = z.object({
  type: z.enum(EPISODE_TYPES),
  status: z.enum(["ongoing", "ended"]),
  startAt: z.date(),
  startPrecision: z.enum(PRECISIONS),
  startDate: localDate,
  endAt: z.date().nullable(),
  endPrecision: z.enum(PRECISIONS).nullable(),
  endDate: localDate.nullable(),
  timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone."),
  /** null is "not recorded". 0 is an answer: no pain. */
  painPeak: z.number().int().min(0).max(10).nullable(),
  symptomIds: z.array(z.string().min(1).max(64)).max(MAX_SYMPTOMS),
  impact: z.enum(IMPACTS).nullable(),
  notes: z.string().min(1).max(MAX_NOTES).nullable(),
  detailsDismissed: z.boolean(),
  // v1.1. Records from v1.0 lack these, which means "not recorded".
  painLocationIds: ids(MAX_LOCATIONS).default([]),
  painQualityIds: ids(MAX_QUALITIES).default([]),
  triggerIds: ids(MAX_TRIGGERS).default([]),
  aura: auraSchema.default(null),
  reliefMethods: reliefSchema.default([]),
});

/** Issue paths are "startAt" or "endAt", so forms can show them by the field. */
export const episodeFieldsSchema = fields.superRefine((e, context) => {
  const fail = (path: "startAt" | "endAt", message: string) =>
    context.addIssue({ code: "custom", path: [path], message });
  const matches = (at: Date, date: string) => localDateOf(at, e.timeZone) === date;

  if (e.aura && e.aura.present !== "yes" && e.aura.typeIds.length > 0) {
    context.addIssue({ code: "custom", path: ["aura"], message: "No aura, so no aura type." });
  }
  if (!matches(e.startAt, e.startDate)) fail("startAt", "The start date and time do not match.");
  if (e.status === "ongoing") {
    if (e.endAt || e.endDate || e.endPrecision) fail("endAt", "An ongoing episode has no end.");
    return;
  }
  // All null means it ended, but when is not known.
  if (!e.endDate) {
    if (e.endAt || e.endPrecision) fail("endAt", "Choose the date it ended.");
    return;
  }
  if (e.endDate < e.startDate) return fail("endAt", "The end is before the start.");
  if (e.endPrecision === "dateOnly") {
    if (e.endAt) fail("endAt", "A date without a time has no exact end.");
    return;
  }
  if (!e.endAt || !e.endPrecision) return fail("endAt", "Choose the time it ended.");
  if (!matches(e.endAt, e.endDate)) fail("endAt", "The end date and time do not match.");
  if (e.startPrecision !== "dateOnly" && e.endAt < e.startAt) {
    fail("endAt", "The end is before the start.");
  }
});

export type EpisodeFields = z.infer<typeof fields>;
export type Episode = EpisodeFields & { id: string };

type Start = Pick<EpisodeFields, "startAt" | "startPrecision" | "startDate">;
type End = Pick<EpisodeFields, "status" | "endAt" | "endPrecision" | "endDate">;

/** What one tap on "Start migraine" saves. */
export function newEpisode(now: Date, timeZone: string): EpisodeFields {
  return {
    type: "migraine",
    ...startedAt(now, timeZone),
    ...STILL_GOING,
    timeZone,
    painPeak: null,
    symptomIds: [],
    impact: null,
    notes: null,
    detailsDismissed: false,
    ...NO_DETAILS,
  };
}

/** The v1.1 details, all "not recorded". */
export const NO_DETAILS = {
  painLocationIds: [],
  painQualityIds: [],
  triggerIds: [],
  aura: null,
  reliefMethods: [],
} satisfies Partial<EpisodeFields>;

export function startedAt(
  at: Date,
  timeZone: string,
  startPrecision: "exact" | "approximate" = "exact",
): Start {
  return { startAt: at, startPrecision, startDate: localDateOf(at, timeZone) };
}

/** A start typed by the user. No time means the date is all that is known. */
export function startedOn(
  date: LocalDate,
  time: LocalTime | null,
  timeZone: string,
  precision: "exact" | "approximate" = "exact",
): Start {
  return time
    ? { startAt: toInstant(date, time, timeZone), startPrecision: precision, startDate: date }
    : // Local noon only places the episode in lists. It is never shown.
      { startAt: toInstant(date, "12:00", timeZone), startPrecision: "dateOnly", startDate: date };
}

export const STILL_GOING: End = {
  status: "ongoing",
  endAt: null,
  endPrecision: null,
  endDate: null,
};

/** It ended, but the user does not know when. */
export const ENDED_UNKNOWN: End = { ...STILL_GOING, status: "ended" };

export function endedAt(
  at: Date,
  timeZone: string,
  endPrecision: "exact" | "approximate" = "exact",
): End {
  return { status: "ended", endAt: at, endPrecision, endDate: localDateOf(at, timeZone) };
}

export function endedOn(
  date: LocalDate,
  time: LocalTime | null,
  timeZone: string,
  precision: "exact" | "approximate" = "exact",
): End {
  return time
    ? { status: "ended", endAt: toInstant(date, time, timeZone), endPrecision: precision, endDate: date }
    : { status: "ended", endAt: null, endPrecision: "dateOnly", endDate: date };
}

/** Milliseconds, or null unless both times are known (PRD calculation rules). */
export function durationOf(e: EpisodeFields): number | null {
  if (!e.endAt || e.startPrecision === "dateOnly" || e.endPrecision === "dateOnly") return null;
  return e.endAt.getTime() - e.startAt.getTime();
}

export function severityWord(value: number): string {
  if (value === 0) return "No pain";
  return value <= 3 ? "mild" : value <= 6 ? "moderate" : "severe";
}

export const newestFirst = (a: EpisodeFields, b: EpisodeFields) =>
  b.startAt.getTime() - a.startAt.getTime();
