/**
 * The fixed lists behind the v1.1 details (EP-11 to EP-14). Keys are
 * permanent: labels may change, but a key is never reused or removed. The
 * head map (v1.3) stores the same location keys as the list.
 */

/** "Left" and "right" are the person's own, never the viewer's. */
export const PAIN_LOCATIONS = [
  { id: "forehead", label: "Forehead" },
  { id: "temple_left", label: "Left temple" },
  { id: "temple_right", label: "Right temple" },
  { id: "eye_left", label: "Around the left eye" },
  { id: "eye_right", label: "Around the right eye" },
  { id: "top", label: "Top of the head" },
  { id: "side_left", label: "Left side of the head" },
  { id: "side_right", label: "Right side of the head" },
  { id: "back", label: "Back of the head" },
  { id: "neck", label: "Neck" },
  { id: "face", label: "Face or jaw" },
  { id: "whole_head", label: "Whole head" },
] as const;

export const PAIN_QUALITIES = [
  { id: "throbbing", label: "Throbbing or pulsing" },
  { id: "pressing", label: "Pressing or tight" },
  { id: "stabbing", label: "Stabbing" },
  { id: "dull", label: "Dull ache" },
  { id: "burning", label: "Burning" },
] as const;

export const AURA_ANSWERS = ["yes", "no", "unsure"] as const;
export type AuraAnswer = (typeof AURA_ANSWERS)[number];
export const AURA_ANSWER_LABELS: Record<AuraAnswer, string> = {
  yes: "Yes",
  no: "No",
  unsure: "Not sure",
};

export const AURA_TYPES = [
  { id: "visual", label: "Visual, such as flashing lights or zigzags" },
  { id: "sensory", label: "Tingling or numbness" },
  { id: "speech", label: "Difficulty speaking" },
  { id: "motor", label: "Weakness" },
] as const;

/** Answers to "Did it help?" for a relief method. */
export const HELPED = ["yes", "some", "no"] as const;
export type Helped = (typeof HELPED)[number];
export const HELPED_LABELS: Record<Helped, string> = {
  yes: "Yes",
  some: "A little",
  no: "No",
};

export const MAX_LOCATIONS = 20;
export const MAX_QUALITIES = 10;
export const MAX_TRIGGERS = 50;
export const MAX_AURA_TYPES = 10;
export const MAX_RELIEF = 30;

const labelIn =
  (list: readonly { id: string; label: string }[], unknown: string) => (id: string) =>
    list.find((o) => o.id === id)?.label ?? unknown;

/** A newer version may add keys. This one shows them without failing. */
export const locationLabel = labelIn(PAIN_LOCATIONS, "Another place");
export const qualityLabel = labelIn(PAIN_QUALITIES, "Another kind of pain");
export const auraTypeLabel = labelIn(AURA_TYPES, "Another kind of aura");
