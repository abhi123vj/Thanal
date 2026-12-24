import { z } from "zod";
import { isLocalDate, isTimeZone, localDateOf } from "@/lib/dates";
import type { Problem, Text } from "@/lib/i18n";

export const CATEGORIES = ["acute", "preventive", "other"] as const;
/** Answers to "Did it help?" */
export const EFFECTS = ["none", "some", "good"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Effect = (typeof EFFECTS)[number];


const dose = z.string().trim().min(1).max(60).nullable();
const name = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(100, "Use at most 100 characters.");

const localDate = z.string().refine(isLocalDate, "Choose a valid date.");

export const medicationFieldsSchema = z.object({
  name,
  category: z.enum(CATEGORIES),
  usualDose: dose,
  archived: z.boolean(),
  // v1.3 (MED-8). Missing in older records, which means "not recorded".
  startedOn: localDate.nullable().default(null),
  stoppedOn: localDate.nullable().default(null),
});
export type MedicationFields = z.infer<typeof medicationFieldsSchema>;
export type Medication = MedicationFields & { id: string };

export const doseFieldsSchema = z
  .object({
    medicationId: z.string().min(1).max(64),
    /** Copied when logged, so renaming a medication leaves history alone. */
    medicationName: name,
    category: z.enum(CATEGORIES),
    dose,
    takenAt: z.date(),
    takenPrecision: z.enum(["exact", "approximate", "dateOnly"]),
    takenDate: z.string().refine(isLocalDate, "Choose a valid date."),
    timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone."),
    episodeId: z.string().min(1).max(64).nullable(),
    effect: z.enum(EFFECTS).nullable(),
    notes: z.string().min(1).max(500).nullable(),
    /** v1.1 (MED-7). Missing in older records. */
    sideEffects: z.string().min(1).max(500).nullable().default(null),
  })
  .refine((d) => localDateOf(d.takenAt, d.timeZone) === d.takenDate, {
    path: ["takenAt"],
    message: "The date and time do not match.",
  });
export type DoseFields = z.infer<typeof doseFieldsSchema>;
export type Dose = DoseFields & { id: string };

export function newDose(
  medication: Medication,
  now: Date,
  timeZone: string,
  episodeId: string | null,
): DoseFields {
  return {
    medicationId: medication.id,
    medicationName: medication.name,
    category: medication.category,
    dose: medication.usualDose,
    takenAt: now,
    takenPrecision: "exact",
    takenDate: localDateOf(now, timeZone),
    timeZone,
    episodeId,
    effect: null,
    notes: null,
    sideEffects: null,
  };
}

/** Why these dates cannot be saved, or null. */
export function periodProblem(
  startedOn: string | null,
  stoppedOn: string | null,
  today: string,
): Problem | null {
  if ((startedOn && startedOn > today) || (stoppedOn && stoppedOn > today)) {
    return "future";
  }
  return startedOn && stoppedOn && stoppedOn < startedOn
    ? "stoppedBeforeStarted"
    : null;
}

/** "Since 1 October 2026", "1 October 2026 to 3 December 2026", or null (MED-8). */
export function describePeriod(
  { t, date }: Text,
  m: Pick<MedicationFields, "startedOn" | "stoppedOn">,
): string | null {
  if (m.startedOn && m.stoppedOn) {
    return t("dates.range", { from: date(m.startedOn), to: date(m.stoppedOn) });
  }
  if (m.startedOn) return t("medication.since", { date: date(m.startedOn) });
  return m.stoppedOn ? t("medication.stopped", { date: date(m.stoppedOn) }) : null;
}
