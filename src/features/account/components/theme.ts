import { DEFAULT_THEME, type Theme, THEMES } from "../domain/profile";

const KEY = "thanal-theme";

/**
 * Runs before the first paint (see app/layout.tsx), so a dark screen never
 * starts with a white flash. The profile holds the real value; this device's
 * copy is only what makes it available early. Until someone chooses, the page
 * is light, even on a dark device (D-72).
 */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}if(t!=="system")document.documentElement.dataset.theme=t==="dark"?"dark":"${DEFAULT_THEME}"})();`;

/** What this device shows before there is a profile: a choice made signed out, or the default. */
export function deviceTheme(): Theme {
  try {
    const kept = localStorage.getItem(KEY);
    return THEMES.find((theme) => theme === kept) ?? DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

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
