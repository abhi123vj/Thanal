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

/**
 * EP-15. What some people notice in the hours or days before an attack. The
 * first two may also be aura, which has its own answer: neither fills in the other.
 */
export const WARNING_SIGNS = [
  "flashes",
  "tingling",
  "tiredness",
  "yawning",
  "neck_stiffness",
  "mood_change",
  "poor_concentration",
  "food_cravings",
  "thirst",
  "light_sound",
  "nausea",
  "frequent_urination",
] as const;

/** How long before the start the first sign came. */
export const WARNING_LEADS = ["under_1h", "1h_to_6h", "6h_to_24h", "over_24h"] as const;
export type WarningLead = (typeof WARNING_LEADS)[number];

/** Answers to "Did it help?" for a relief method. */
export const HELPED = ["yes", "some", "no"] as const;
export type Helped = (typeof HELPED)[number];


export const MAX_LOCATIONS = 20;
export const MAX_QUALITIES = 10;
export const MAX_TRIGGERS = 50;
export const MAX_AURA_TYPES = 10;
export const MAX_RELIEF = 30;
export const MAX_WARNING_SIGNS = 30;

/** A newer version may add keys. This one shows them without failing. */
const known = <T extends string>(list: readonly T[], id: string): T | "unknown" =>
  list.find((o) => o === id) ?? "unknown";
export const locationLabel = ({ t }: Text, id: string): string =>
  t(`labels.location.${known(PAIN_LOCATIONS, id)}`);
export const qualityLabel = ({ t }: Text, id: string): string =>
  t(`labels.quality.${known(PAIN_QUALITIES, id)}`);
export const auraTypeLabel = ({ t }: Text, id: string): string =>
  t(`labels.auraType.${known(AURA_TYPES, id)}`);
export const warningSignLabel = ({ t }: Text, id: string): string =>
  t(`labels.warningSign.${known(WARNING_SIGNS, id)}`);
