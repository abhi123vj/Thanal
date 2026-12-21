/**
 * Text size and movement (D-67). About this screen and these eyes, so they stay
 * on this device like the language, and signing out keeps them: they say
 * nothing about health. Set on <html>, which globals.css reads.
 */
export const TEXT_SIZES = ["standard", "large", "larger"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

const TEXT_KEY = "thanal-text-size";
const MOTION_KEY = "thanal-motion";

/** Runs before the first paint, beside the theme's (app/layout.tsx), so nothing jumps. */
export const DISPLAY_SCRIPT = `try{var d=document.documentElement.dataset,s=localStorage.getItem("${TEXT_KEY}");if(s==="large"||s==="larger")d.textSize=s;if(localStorage.getItem("${MOTION_KEY}")==="reduced")d.motion="reduced"}catch(e){}`;

const listeners = new Set<() => void>();
export function watchDisplay(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function keep(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked. The choice still applies to this page.
  }
  for (const listener of listeners) listener();
}

export const getTextSize = (): TextSize =>
  TEXT_SIZES.find((size) => size === document.documentElement.dataset.textSize) ?? "standard";

export function setTextSize(size: TextSize) {
  const { dataset } = document.documentElement;
  if (size === "standard") delete dataset.textSize;
  else dataset.textSize = size;
  keep(TEXT_KEY, size === "standard" ? null : size);
}

/** The choice made here. The device's own setting is respected as well. */
export const isMotionReduced = () => document.documentElement.dataset.motion === "reduced";

export function setMotionReduced(reduced: boolean) {
  const { dataset } = document.documentElement;
  if (reduced) dataset.motion = "reduced";
  else delete dataset.motion;
  keep(MOTION_KEY, reduced ? "reduced" : null);
}
