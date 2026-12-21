import { type Theme } from "../domain/profile";

const KEY = "thanal-theme";

/**
 * Runs before the first paint (see app/layout.tsx), so a dark screen never
 * starts with a white flash. The profile holds the real value; this device's
 * copy is only what makes it available early.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage can be blocked. The theme still applies to this page.
  }
}
