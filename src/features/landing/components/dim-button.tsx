"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { applyTheme } from "@/features/account/components/theme";

const darkQuery = "(prefers-color-scheme: dark)";

function watch(onChange: () => void) {
  const query = window.matchMedia(darkQuery);
  const observer = new MutationObserver(onChange);
  query.addEventListener("change", onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    query.removeEventListener("change", onChange);
    observer.disconnect();
  };
}
function isDark() {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === "dark" : window.matchMedia(darkQuery).matches;
}

/** Someone may arrive here during an attack. Works signed out, on this device only. */
export function DimButton() {
  const dark = useSyncExternalStore(watch, isDark, () => false);
  const { t } = useText();
  const Icon = dark ? Sun : Moon;
  const key = dark ? "landing.brighten" : "landing.dim";
  // Only the icon until there is room for the words in every language.
  return (
    <Button
      variant="ghost"
      className="min-w-11 px-3"
      title={t.markup(key, { hidden: (words) => words })}
      onClick={() => applyTheme(dark ? "light" : "dark")}
    >
      <Icon aria-hidden className="size-5" />
      <span className="sr-only 2xl:not-sr-only">
        {t.rich(key, { hidden: (words) => <span className="sr-only">{words}</span> })}
      </span>
    </Button>
  );
}
