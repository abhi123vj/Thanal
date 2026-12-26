"use client";

import { Check, Moon, Sun } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { updateProfile } from "../data/profile";
import { DEFAULT_THEME, type Theme, THEMES } from "../domain/profile";
import { applyTheme } from "./theme";

function useTheme() {
  const { userId, profile } = useRecords();
  // Shown at once; the profile catches up a moment later.
  const [chosen, setChosen] = useState<Theme | null>(null);
  const stored = profile?.theme ?? DEFAULT_THEME;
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

/** A page of Thanal, drawn small in one theme, whatever the page around it uses. */
function MiniPage({ scheme }: { scheme: "light" | "dark" }) {
  return (
    <span
      data-scheme={scheme}
      className="absolute inset-0 flex flex-col gap-[7%] bg-background p-[11%]"
    >
      <span className="h-[9%] w-[46%] rounded-full bg-text/75" />
      <span className="h-[24%] rounded-md border border-primary-strong/40 bg-primary" />
      <span className="flex flex-1 items-end gap-[6%] rounded-md border border-border bg-surface px-[9%] pt-[7%]">
        {[45, 80, 30, 62].map((height) => (
          <span key={height} style={{ height: `${height}%` }} className="flex-1 rounded-t-[2px] bg-migraine/80" />
        ))}
      </span>
    </span>
  );
}

/** The three themes as pictures of themselves. */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const { t } = useText();
  return (
    <div
      role="radiogroup"
      aria-label={t("theme.title")}
      aria-describedby="theme-note"
      className="grid grid-cols-3 gap-3 sm:gap-4"
    >
      {THEMES.map((value) => (
        <label key={value} className="group relative flex min-w-0 flex-col gap-2 rounded-2xl">
          <input
            type="radio"
            name="theme"
            className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
            checked={theme === value}
            onChange={() => setTheme(value)}
          />
          <span
            aria-hidden
            className="relative block aspect-[4/3] overflow-hidden rounded-2xl border border-control outline-2 outline-offset-2 outline-transparent transition-[outline-color,border-color] duration-150 group-hover:border-primary-strong peer-checked:border-primary-strong peer-checked:outline-primary-strong peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring peer-focus-visible:ring-offset-4 peer-focus-visible:ring-offset-background"
          >
            {value === "system" ? (
              <>
                <MiniPage scheme="light" />
                <span className="absolute inset-0 [clip-path:inset(0_0_0_50%)]">
                  <MiniPage scheme="dark" />
                </span>
              </>
            ) : (
              <MiniPage scheme={value} />
            )}
          </span>
          <span className="flex items-start justify-center gap-1.5 px-0.5 text-center text-sm leading-snug peer-checked:font-semibold sm:text-base">
            {theme === value && (
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-strong max-sm:hidden" />
            )}
            {t(`theme.${value}`)}
          </span>
        </label>
      ))}
    </div>
  );
}
