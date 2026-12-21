import { z } from "zod";
import { isLocalDate, isTimeZone, type LocalDate } from "@/lib/dates";

/** The check-in's built-in questions (CHK-2). Keys are permanent. */
export const QUESTIONS = ["headache", "wellbeing", "sleep_quality", "stress", "hydration"] as const;
export type Question = (typeof QUESTIONS)[number];
export type ScaleQuestion = Exclude<Question, "headache">;
export type ScaleField = "wellbeing" | "sleepQuality" | "stress" | "hydration";

export const FIELD_OF: Record<ScaleQuestion, ScaleField> = {
  wellbeing: "wellbeing",
  sleep_quality: "sleepQuality",
  stress: "stress",
  hydration: "hydration",
};

export const SCALE = [1, 2, 3, 4, 5] as const;
export type ScaleValue = (typeof SCALE)[number];

/** Five words for each answer, from 1 to 5. */
export const SCALES: Record<ScaleQuestion, { title: string; words: readonly string[] }> = {
  wellbeing: {
    title: "How do you feel overall?",
    words: ["Very poor", "Poor", "Okay", "Good", "Very good"],
  },
  sleep_quality: {
    title: "How did you sleep?",
    words: ["Very badly", "Badly", "Okay", "Well", "Very well"],
  },
  stress: {
    title: "How stressed are you?",
    words: ["Not at all", "A little", "Somewhat", "Very", "Extremely"],
  },
  hydration: {
    title: "How much have you drunk?",
    words: ["Very little", "Less than usual", "As usual", "More than usual", "A lot"],
  },
};
export const CUSTOM_WORDS = ["1, low", "2", "3", "4", "5, high"] as const;

export const QUESTION_LABELS: Record<Question, string> = {
  headache: "Headache or migraine",
  wellbeing: "Overall wellbeing",
  sleep_quality: "Sleep quality",
  stress: "Stress",
  hydration: "Drinking",
};

export const MAX_CUSTOM_FACTORS = 20;

const scale = z.number().int().min(1).max(5);
const answer = scale.nullable().default(null);

/**
 * Only the date and time zone are always there. A missing answer is "not
 * recorded", like null, so two devices can each add theirs (D-41).
 */
export const checkInFieldsSchema = z.object({
  date: z.string().refine(isLocalDate, "Choose a valid date."),
  timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone."),
  hadHeadache: z.boolean().nullable().default(null),
  hadMigraine: z.boolean().nullable().default(null),
  wellbeing: answer,
  sleepQuality: answer,
  stress: answer,
  hydration: answer,
  customFactors: z
    .record(z.string().min(1).max(64), scale)
    .default({})
    .refine((f) => Object.keys(f).length <= MAX_CUSTOM_FACTORS, "Too many questions."),
});
export type CheckInFields = z.infer<typeof checkInFieldsSchema>;
/** The ID is the date. */
export type CheckIn = CheckInFields & { id: string };

export type CheckInAnswers = Omit<CheckInFields, "date" | "timeZone">;

/** Whether any question has an answer. */
export const isAnswered = (c: CheckInAnswers) =>
  c.hadHeadache !== null ||
  c.hadMigraine !== null ||
  c.wellbeing !== null ||
  c.sleepQuality !== null ||
  c.stress !== null ||
  c.hydration !== null ||
  Object.keys(c.customFactors).length > 0;

/**
 * D-41. A check-in that says yes adds its day to the counts; one that says no
 * removes nothing, because an episode on that day is a record too.
 */
export const reportsHeadache = (c: Pick<CheckInFields, "hadHeadache" | "hadMigraine">) =>
  c.hadHeadache === true || c.hadMigraine === true;
export const reportsMigraine = (c: Pick<CheckInFields, "hadMigraine">) => c.hadMigraine === true;

/** A day the person said had neither, which is the only "no headache" there is. */
export const reportsClearDay = (c: Pick<CheckInFields, "hadHeadache" | "hadMigraine">) =>
  c.hadHeadache === false && c.hadMigraine !== true;

export const checkInOn = <C extends { date: LocalDate }>(
  checkIns: readonly C[],
  date: LocalDate,
): C | undefined => checkIns.find((c) => c.date === date);
