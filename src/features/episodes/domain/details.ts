import type { Text } from "@/lib/i18n";

/**
 * The fixed lists behind the v1.1 details (EP-11 to EP-14). Keys are
 * permanent: labels may change, but a key is never reused or removed. The
 * head map (v1.3) stores the same location keys as the list.
 */

/** "Left" and "right" are the person's own, never the viewer's. */
export const PAIN_LOCATIONS = [
  "forehead",
  "temple_left",
  "temple_right",
  "eye_left",
  "eye_right",
  "top",
  "side_left",
  "side_right",
  "back",
  "neck",
  "face",
  "whole_head",
] as const;

export const PAIN_QUALITIES = ["throbbing", "pressing", "stabbing", "dull", "burning"] as const;

export const AURA_ANSWERS = ["yes", "no", "unsure"] as const;
export type AuraAnswer = (typeof AURA_ANSWERS)[number];

export const AURA_TYPES = ["visual", "sensory", "speech", "motor"] as const;

/** Answers to "Did it help?" for a relief method. */
export const HELPED = ["yes", "some", "no"] as const;
export type Helped = (typeof HELPED)[number];


export const MAX_LOCATIONS = 20;
export const MAX_QUALITIES = 10;
export const MAX_TRIGGERS = 50;
export const MAX_AURA_TYPES = 10;
export const MAX_RELIEF = 30;

/** A newer version may add keys. This one shows them without failing. */
const known = <T extends string>(list: readonly T[], id: string): T | "unknown" =>
  list.find((o) => o === id) ?? "unknown";
export const locationLabel = ({ t }: Text, id: string): string =>
  t(`labels.location.${known(PAIN_LOCATIONS, id)}`);
export const qualityLabel = ({ t }: Text, id: string): string =>
  t(`labels.quality.${known(PAIN_QUALITIES, id)}`);
export const auraTypeLabel = ({ t }: Text, id: string): string =>
  t(`labels.auraType.${known(AURA_TYPES, id)}`);
