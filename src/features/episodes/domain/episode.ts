import { z } from "zod";
import {
  isLocalDate,
  isTimeZone,
  type LocalDate,
  localDateOf,
  type LocalTime,
  toInstant,
} from "@/lib/dates";
import type { Problem } from "@/lib/i18n";
import {
  AURA_ANSWERS,
  HELPED,
  MAX_AURA_TYPES,
  MAX_LOCATIONS,
  MAX_QUALITIES,
  MAX_RELIEF,
  MAX_TRIGGERS,
  MAX_WARNING_SIGNS,
  WARNING_LEADS,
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


const localDate = z.string().refine(isLocalDate, "Choose a valid date.");
const optionId = z.string().min(1).max(64);
const ids = (max: number) => z.array(optionId).max(max);

/** EP-13. null is "not recorded". Types are only kept when there was an aura. */
export const auraSchema = z
  .object({ present: z.enum(AURA_ANSWERS), typeIds: ids(MAX_AURA_TYPES) })
  .nullable();
export type Aura = z.infer<typeof auraSchema>;

/**
 * EP-15. null is "not recorded", which is not the same as "no". Signs and how
 * long before are only kept when there were any.
 */
export const warningSchema = z
  .object({
    present: z.enum(AURA_ANSWERS),
    signIds: ids(MAX_WARNING_SIGNS),
    lead: z.enum(WARNING_LEADS).nullable(),
  })
  .nullable();
export type Warning = z.infer<typeof warningSchema>;

/** EP-14. Each method once, with the answer to "Did it help?" */
export const reliefSchema = z
  .array(z.object({ id: optionId, helped: z.enum(HELPED).nullable() }))
  .max(MAX_RELIEF);
export type Relief = z.infer<typeof reliefSchema>[number];

export const MAX_UPDATES = 100;
export const MAX_UPDATE_NOTE = 500;

/**
 * How it was at one moment of an ongoing episode (v1.5). A new update never
 * changes an earlier one. Lists hold what was noted then, not the whole
 * episode: the episode's own fields keep that.
 */
export const updateSchema = z.object({
  id: optionId,
  at: z.date(),
  /** null: pain was not noted in this update. */
  pain: z.number().int().min(0).max(10).nullable(),
  symptomIds: ids(MAX_SYMPTOMS),
  painLocationIds: ids(MAX_LOCATIONS),
  note: z.string().min(1).max(MAX_UPDATE_NOTE).nullable(),
});
export type EpisodeUpdate = z.infer<typeof updateSchema>;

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
  // v1.5. Missing in older records, which means none were noted.
  updates: z.array(updateSchema).max(MAX_UPDATES).default([]),
  // v1.7. What was noticed before the start (D-71).
  warning: warningSchema.default(null),
});

/**
 * Issue paths are "startAt" or "endAt", so forms can show them by the field.
 * A message that people can see is a `Problem`; the others only tell developers.
 */
export const episodeFieldsSchema = fields.superRefine((e, context) => {
  const fail = (path: "startAt" | "endAt", message: string) =>
    context.addIssue({ code: "custom", path: [path], message });
  const matches = (at: Date, date: string) => localDateOf(at, e.timeZone) === date;

  if (e.aura && e.aura.present !== "yes" && e.aura.typeIds.length > 0) {
    context.addIssue({ code: "custom", path: ["aura"], message: "No aura, so no aura type." });
  }
  if (e.warning && e.warning.present !== "yes" && (e.warning.signIds.length > 0 || e.warning.lead)) {
    context.addIssue({ code: "custom", path: ["warning"], message: "No signs, so nothing about them." });
  }
  if (!matches(e.startAt, e.startDate)) fail("startAt", "The start date and time do not match.");
  if (e.status === "ongoing") {
    if (e.endAt || e.endDate || e.endPrecision) fail("endAt", "An ongoing episode has no end.");
    return;
  }
  // All null means it ended, but when is not known.
  if (!e.endDate) {
    if (e.endAt || e.endPrecision) fail("endAt", "chooseEndDate" satisfies Problem);
    return;
  }
  if (e.endDate < e.startDate) return fail("endAt", "endBeforeStart" satisfies Problem);
  if (e.endPrecision === "dateOnly") {
    if (e.endAt) fail("endAt", "A date without a time has no exact end.");
    return;
  }
  if (!e.endAt || !e.endPrecision) return fail("endAt", "chooseEndTime" satisfies Problem);
  if (!matches(e.endAt, e.endDate)) fail("endAt", "The end date and time do not match.");
  if (e.startPrecision !== "dateOnly" && e.endAt < e.startAt) {
    fail("endAt", "endBeforeStart" satisfies Problem);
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

/** The details added after v1.0, all "not recorded". */
export const NO_DETAILS = {
  painLocationIds: [],
  painQualityIds: [],
  triggerIds: [],
  aura: null,
  reliefMethods: [],
  updates: [],
  warning: null,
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

/** Its words are t(`labels.severity.${band}`). */
export function severityBand(value: number): "none" | "mild" | "moderate" | "severe" {
  if (value === 0) return "none";
  return value <= 3 ? "mild" : value <= 6 ? "moderate" : "severe";
}

export const newestFirst = (a: EpisodeFields, b: EpisodeFields) =>
  b.startAt.getTime() - a.startAt.getTime();
