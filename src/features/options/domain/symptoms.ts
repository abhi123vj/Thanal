import { z } from "zod";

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

export const customOptionFieldsSchema = z.object({
  kind: z.literal("symptom"),
  label: z.string().trim().min(1, "Enter a name.").max(40, "Use at most 40 characters."),
  archived: z.boolean(),
});
export type CustomOptionFields = z.infer<typeof customOptionFieldsSchema>;
export type CustomOption = CustomOptionFields & { id: string };
export type SymptomOption = { id: string; label: string };

/** Works for hidden and archived symptoms too, so old records stay readable. */
export function symptomLabel(id: string, custom: readonly CustomOption[]): string {
  return (
    BUILT_IN_SYMPTOMS.find((s) => s.id === id)?.label ??
    custom.find((o) => o.id === id)?.label ??
    "Unknown symptom"
  );
}

/**
 * The symptoms to offer, most used first (D-09). Pass every episode, newest
 * first: only the 20 most recent count. Unused ones keep their built-in order.
 */
export function symptomChoices(
  recentEpisodes: readonly { symptomIds: readonly string[] }[],
  custom: readonly CustomOption[],
  hiddenIds: readonly string[],
): SymptomOption[] {
  const uses = new Map<string, number>();
  for (const { symptomIds } of recentEpisodes.slice(0, 20)) {
    for (const id of symptomIds) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const offered = [
    ...BUILT_IN_SYMPTOMS.filter((s) => !hiddenIds.includes(s.id)),
    ...custom.filter((o) => !o.archived).map(({ id, label }) => ({ id, label })),
  ];
  return offered.sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
}
