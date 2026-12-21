import { z } from "zod";

/** What a custom option is for. A kind never changes. */
export const OPTION_KINDS = ["symptom", "trigger", "relief", "check_in_factor"] as const;
export type OptionKind = (typeof OPTION_KINDS)[number];

/** Keys are permanent: labels may change, keys never do. */
export const BUILT_IN_SYMPTOMS = [
  { id: "head_pain", label: "Head pain" },
  { id: "nausea", label: "Nausea" },
  { id: "vomiting", label: "Vomiting" },
  { id: "light_sensitivity", label: "Sensitivity to light" },
  { id: "sound_sensitivity", label: "Sensitivity to sound" },
  { id: "smell_sensitivity", label: "Sensitivity to smell" },
  { id: "dizziness", label: "Dizziness" },
  { id: "visual_disturbance", label: "Visual disturbances" },
  { id: "neck_stiffness", label: "Neck stiffness" },
  { id: "fatigue", label: "Fatigue" },
  { id: "brain_fog", label: "Brain fog" },
  { id: "difficulty_concentrating", label: "Difficulty concentrating" },
] as const;

/** TRG-1. Always shown as "possible triggers" (TRG-3). */
export const BUILT_IN_TRIGGERS = [
  { id: "stress", label: "Stress" },
  { id: "lack_of_sleep", label: "Lack of sleep" },
  { id: "excess_sleep", label: "Too much sleep" },
  { id: "dehydration", label: "Not drinking enough" },
  { id: "skipped_meal", label: "Skipped meal" },
  { id: "certain_foods", label: "Certain foods" },
  { id: "caffeine_change", label: "Change in caffeine" },
  { id: "weather_change", label: "Weather change" },
  { id: "screen_exposure", label: "Screen time" },
  { id: "physical_exertion", label: "Physical exertion" },
  { id: "hormonal_change", label: "Hormonal changes" },
] as const;

export const BUILT_IN_RELIEF = [
  { id: "rest", label: "Rest" },
  { id: "dark_room", label: "Dark room" },
  { id: "sleep", label: "Sleep" },
  { id: "cold_compress", label: "Cold compress" },
  { id: "warm_compress", label: "Warm compress" },
  { id: "hydration", label: "Drinking water" },
  { id: "fresh_air", label: "Fresh air" },
  { id: "relaxation", label: "Relaxation" },
] as const;

export type Option = { id: string; label: string };

export const BUILT_IN: Record<OptionKind, readonly Option[]> = {
  symptom: BUILT_IN_SYMPTOMS,
  trigger: BUILT_IN_TRIGGERS,
  relief: BUILT_IN_RELIEF,
  // The check-in's own questions are in the check-in feature.
  check_in_factor: [],
};

/** Words for each kind, so screens about different kinds read naturally. */
export const KIND_WORDS: Record<OptionKind, { one: string; many: string; unknown: string }> = {
  symptom: { one: "symptom", many: "symptoms", unknown: "Unknown symptom" },
  trigger: { one: "possible trigger", many: "possible triggers", unknown: "Unknown trigger" },
  relief: { one: "relief method", many: "relief methods", unknown: "Unknown relief method" },
  check_in_factor: { one: "question", many: "questions", unknown: "Unknown question" },
};

export const customOptionFieldsSchema = z.object({
  kind: z.enum(OPTION_KINDS),
  label: z.string().trim().min(1, "Enter a name.").max(40, "Use at most 40 characters."),
  archived: z.boolean(),
});
export type CustomOptionFields = z.infer<typeof customOptionFieldsSchema>;
export type CustomOption = CustomOptionFields & { id: string };
export type SymptomOption = Option;

/** Works for hidden and archived options too, so old records stay readable. */
export function optionLabel(
  kind: OptionKind,
  id: string,
  custom: readonly CustomOption[],
): string {
  return (
    BUILT_IN[kind].find((o) => o.id === id)?.label ??
    custom.find((o) => o.id === id && o.kind === kind)?.label ??
    KIND_WORDS[kind].unknown
  );
}

export const symptomLabel = (id: string, custom: readonly CustomOption[]) =>
  optionLabel("symptom", id, custom);

/**
 * The options to offer, most used first (D-09). Pass the IDs used by each
 * episode, newest first: only the 20 most recent count. Unused ones keep their
 * built-in order.
 */
export function optionChoices(
  kind: OptionKind,
  recentUses: readonly (readonly string[])[],
  custom: readonly CustomOption[],
  hiddenIds: readonly string[],
): Option[] {
  const uses = new Map<string, number>();
  for (const ids of recentUses.slice(0, 20)) {
    for (const id of ids) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const offered = [
    ...BUILT_IN[kind].filter((o) => !hiddenIds.includes(o.id)),
    ...custom
      .filter((o) => o.kind === kind && !o.archived)
      .map(({ id, label }) => ({ id, label })),
  ];
  return offered.sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
}

export const symptomChoices = (
  recentEpisodes: readonly { symptomIds: readonly string[] }[],
  custom: readonly CustomOption[],
  hiddenIds: readonly string[],
) =>
  optionChoices(
    "symptom",
    recentEpisodes.map((e) => e.symptomIds),
    custom,
    hiddenIds,
  );
