"use client";

import { cn } from "cn";
import { ChevronDown, Languages } from "lucide-react";
import { useLanguage } from "@/components/text-provider";
import { LOCALE_NAMES, LOCALES } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/language";

/**
 * The device's own list of choices, under a button. It works by touch, keyboard
 * and screen reader everywhere, also before the person has signed in.
 */
export function LanguageSwitch({
  compact = false,
  className,
}: {
  /** Only the icon, where space is short. */
  compact?: boolean;
  className?: string;
}) {
  const { text, setLocale } = useLanguage();
  return (
    <span
      className={cn(
        "relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl hover:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring print:hidden",
        !compact && "border border-control bg-surface px-3",
        className,
      )}
    >
      <Languages aria-hidden className="size-5" />
      {!compact && (
        <>
          <span aria-hidden>{LOCALE_NAMES[text.locale]}</span>
          <ChevronDown aria-hidden className="size-4 text-text-muted" />
        </>
      )}
      <select
        aria-label={text.t("language.label")}
        title={text.t("language.label")}
        value={text.locale}
        onChange={(event) => {
          if (isLocale(event.target.value)) setLocale(event.target.value);
        }}
        className="absolute inset-0 size-full cursor-pointer appearance-none bg-surface text-base text-text opacity-0"
      >
        {LOCALES.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {LOCALE_NAMES[locale]}
          </option>
        ))}
      </select>
    </span>
  );
}

/** The same choice with every language in view, for Settings. */
export function LanguageChoice() {
  const { text, setLocale } = useLanguage();
  return (
    <fieldset aria-describedby="language-note">
      <legend className="text-lg font-semibold">{text.t("language.label")}</legend>
      <div className="mt-1">
        {LOCALES.map((locale) => (
          <label key={locale} lang={locale} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="language"
              className="size-5 shrink-0 accent-primary-strong"
              checked={text.locale === locale}
              onChange={() => setLocale(locale)}
            />
            {LOCALE_NAMES[locale]}
          </label>
        ))}
      </div>
      <p id="language-note" className="mt-1 text-sm text-text-muted">
        {text.t("language.note")}
      </p>
    </fieldset>
  );
}
