"use client";

import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useSyncExternalStore,
} from "react";
import { DEFAULT_LOCALE, getText, type Locale, LOCALES, type Text } from "@/lib/i18n";
import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_AGE, languageIn } from "@/lib/i18n/language";

type Language = { text: Text; setLocale: (locale: Locale) => void };

// English without a provider, so that a component can be tested by itself.
const LanguageContext = createContext<Language>({
  text: getText(DEFAULT_LOCALE),
  setLocale: () => {},
});

/** The page titles set in src/app. */
const TITLES = ["app.name", "landing.title"] as const;

const listeners = new Set<() => void>();
/** Used when cookies are blocked. The choice then lasts until the page closes. */
let unsaved: Locale | null = null;

function watch(listener: () => void) {
  listeners.add(listener);
  // Another tab may have changed it.
  document.addEventListener("visibilitychange", listener);
  return () => {
    listeners.delete(listener);
    document.removeEventListener("visibilitychange", listener);
  };
}

function choose(locale: Locale) {
  unsaved = locale;
  document.cookie = `${LANGUAGE_COOKIE}=${locale}; path=/; max-age=${LANGUAGE_COOKIE_AGE}; samesite=lax`;
  // Safari forgets a cookie set by a script after a week, but not the server's.
  // Without a connection, src/proxy.ts renews it on the next visit.
  fetch("/api/language", { method: "PUT", body: locale, keepalive: true }).catch(() => {});
  for (const listener of listeners) listener();
}

/**
 * The language of everything inside it. `initial` is what the server used. A
 * page kept for offline use can be older than the choice, so the cookie wins.
 */
export function LanguageProvider({
  initial,
  children,
}: {
  initial: Locale;
  children: React.ReactNode;
}) {
  const locale = useSyncExternalStore(
    watch,
    () => languageIn(document.cookie) ?? unsaved ?? initial,
    () => initial,
  );
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    // The server names pages, and its title can stream in after this runs. Only
    // the titles it gives are translated here; other titles are left alone.
    const retitle = () => {
      const key = TITLES.find((title) =>
        LOCALES.some((other) => document.title === getText(other).t(title)),
      );
      const wanted = key && getText(locale).t(key);
      if (wanted && document.title !== wanted) document.title = wanted;
    };
    retitle();
    const observer = new MutationObserver(retitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [locale]);
  const setLocale = useCallback((next: Locale) => choose(next), []);
  const value = useMemo(() => ({ text: getText(locale), setLocale }), [locale, setLocale]);
  return <LanguageContext value={value}>{children}</LanguageContext>;
}

/** The messages, and the way to write dates, in the chosen language. */
export const useText = (): Text => useContext(LanguageContext).text;
export const useLanguage = (): Language => useContext(LanguageContext);
