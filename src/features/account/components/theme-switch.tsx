"use client";

import { Moon, Sun } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { updateProfile } from "../data/profile";
import { type Theme, THEMES } from "../domain/profile";
import { applyTheme } from "./theme";

function useTheme() {
  const { userId, profile } = useRecords();
  // Shown at once; the profile catches up a moment later.
  const [chosen, setChosen] = useState<Theme | null>(null);
  const stored = profile?.theme ?? "system";
  const [seen, setSeen] = useState(stored);
  if (seen !== stored) {
    setSeen(stored);
    setChosen(null);
  }
  return {
    theme: chosen ?? stored,
    setTheme(theme: Theme) {
      setChosen(theme);
      applyTheme(theme);
      updateProfile(userId, { theme });
    },
  };
}

const darkQuery = "(prefers-color-scheme: dark)";
function watchSystem(onChange: () => void) {
  const query = window.matchMedia(darkQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** One tap between light and dark, for when light starts to hurt. */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const { t } = useText();
  const systemDark = useSyncExternalStore(
    watchSystem,
    () => window.matchMedia(darkQuery).matches,
    () => false,
  );
  const dark = theme === "dark" || (theme === "system" && systemDark);
  const Icon = dark ? Sun : Moon;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t(dark ? "theme.useLight" : "theme.useDark")}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}

export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const { t } = useText();
  return (
    <fieldset>
      <legend className="text-lg font-semibold">{t("theme.title")}</legend>
      <div className="mt-1">
        {THEMES.map((value) => (
          <label key={value} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="theme"
              className="size-5 shrink-0 accent-primary-strong"
              checked={theme === value}
              onChange={() => setTheme(value)}
            />
            {t(`theme.${value}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
