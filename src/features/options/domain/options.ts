import { z } from "zod";
import type { MessageKey, Problem, Text } from "@/lib/i18n";

/** What a custom option is for. A kind never changes. */
export const OPTION_KINDS = ["symptom", "trigger", "relief", "check_in_factor"] as const;
export type OptionKind = (typeof OPTION_KINDS)[number];

/** Keys are permanent. Their names are the messages under "options". */
export const BUILT_IN_SYMPTOMS = [
  "head_pain",
  "nausea",
  "vomiting",
  "light_sensitivity",
  "sound_sensitivity",
  "smell_sensitivity",
  "dizziness",
  "visual_disturbance",
  "neck_stiffness",
  "fatigue",
  "brain_fog",
  "difficulty_concentrating",
] as const;

/** TRG-1. Always shown as "possible triggers" (TRG-3). */
export const BUILT_IN_TRIGGERS = [
  "stress",
  "lack_of_sleep",
  "excess_sleep",
  "dehydration",
  "skipped_meal",
  "certain_foods",
  "caffeine_change",
  "weather_change",
  "screen_exposure",
  "physical_exertion",
  "hormonal_change",
] as const;

export const BUILT_IN_RELIEF = [
  "rest",
  "dark_room",
  "sleep",
  "cold_compress",
  "warm_compress",
  "hydration",
  "fresh_air",
  "relaxation",
] as const;

export const BUILT_IN: Record<OptionKind, readonly string[]> = {
  symptom: BUILT_IN_SYMPTOMS,
  trigger: BUILT_IN_TRIGGERS,
  relief: BUILT_IN_RELIEF,
  // The check-in's own questions are in the check-in feature.
  check_in_factor: [],
};


export const customOptionFieldsSchema = z.object({
  kind: z.enum(OPTION_KINDS),
  label: z.string().trim().min(1, "enterName" satisfies Problem).max(40, "longOptionName" satisfies Problem),
  archived: z.boolean(),
});
export type CustomOptionFields = z.infer<typeof customOptionFieldsSchema>;
export type CustomOption = CustomOptionFields & { id: string };


/** The name of a built-in option. */
export const builtInLabel = ({ t }: Text, kind: OptionKind, id: string): string =>
  t(`options.${kind}.${id}` as MessageKey);

/** Works for hidden and archived options too, so old records stay readable. */
export function optionLabel(
  text: Text,
  kind: OptionKind,
  id: string,
  custom: readonly CustomOption[],
): string {
  if (BUILT_IN[kind].includes(id)) return builtInLabel(text, kind, id);
  return (
    custom.find((o) => o.id === id && o.kind === kind)?.label ?? text.t(`options.${kind}.unknown`)
  );
}

export const symptomLabel = (text: Text, id: string, custom: readonly CustomOption[]) =>
  optionLabel(text, "symptom", id, custom);

/**
 * The IDs of the options to offer, most used first (D-09). Pass the IDs used by each
 * episode, newest first: only the 20 most recent count. Unused ones keep their
 * built-in order.
 */
export function optionChoices(
  kind: OptionKind,
  recentUses: readonly (readonly string[])[],
  custom: readonly CustomOption[],
  hiddenIds: readonly string[],
): string[] {
  const uses = new Map<string, number>();
  for (const ids of recentUses.slice(0, 20)) {
    for (const id of ids) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const offered = [
    ...BUILT_IN[kind].filter((id) => !hiddenIds.includes(id)),
    ...custom.filter((o) => o.kind === kind && !o.archived).map((o) => o.id),
  ];
  return offered.sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0));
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
