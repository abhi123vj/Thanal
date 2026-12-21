"use client";

import { cn } from "cn";
import { Check, ChevronDown, Languages } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useLanguage } from "@/components/text-provider";
import { LOCALE_NAMES, LOCALES } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/language";

/**
 * A button that opens a short menu of languages, each named in itself. Radix
 * gives it keyboard use, focus return and the menu roles; the menu is drawn in
 * place rather than in a portal, so it takes the colours of the page it is on.
 */
export function LanguageSwitch({
  compact = false,
  className,
}: {
  /** The icon and an arrow only, where space is short. */
  compact?: boolean;
  className?: string;
}) {
  const { text, setLocale } = useLanguage();
  const label = text.t("language.label");
  const current = LOCALE_NAMES[text.locale];
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`${label}: ${current}`}
        title={label}
        className={cn(
          "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring data-[state=open]:bg-accent print:hidden",
          !compact && "gap-2 border border-control bg-surface px-3",
          className,
        )}
      >
        <Languages aria-hidden className="size-5 shrink-0" />
        {!compact && <span lang={text.locale}>{current}</span>}
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-text-muted transition-transform duration-150 [[data-state=open]>&]:rotate-180"
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="z-50 min-w-[11rem] rounded-2xl border border-border bg-surface p-1.5 text-text shadow-soft outline-none data-[state=open]:animate-fade"
      >
        <DropdownMenu.Label className="px-3 pt-1.5 pb-1 text-sm text-text-muted">{label}</DropdownMenu.Label>
        <DropdownMenu.RadioGroup
          value={text.locale}
          onValueChange={(next) => {
            if (isLocale(next)) setLocale(next);
          }}
        >
          {LOCALES.map((locale) => (
            <DropdownMenu.RadioItem
              key={locale}
              value={locale}
              lang={locale}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-6 rounded-xl px-3 text-base outline-none select-none data-[highlighted]:bg-primary-soft data-[state=checked]:font-medium"
            >
              {LOCALE_NAMES[locale]}
              <DropdownMenu.ItemIndicator>
                <Check aria-hidden className="size-4 text-primary-strong" />
              </DropdownMenu.ItemIndicator>
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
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
