import { DEFAULT_LOCALE, type Locale, LOCALES } from ".";

/**
 * The chosen language is a cookie, not a part of the profile: the server needs
 * it to send the page in the right language, also before anyone signs in.
 */
export const LANGUAGE_COOKIE = "thanal-language";
export const LANGUAGE_COOKIE_AGE = 365 * 86_400;

export const isLocale = (value: unknown): value is Locale =>
  (LOCALES as readonly unknown[]).includes(value);

/** The choice in a "Cookie" header or document.cookie, or null. */
export function languageIn(cookies: string | null | undefined): Locale | null {
  const found = new RegExp(`(?:^|;\\s*)${LANGUAGE_COOKIE}=([^;]*)`).exec(cookies ?? "")?.[1];
  return isLocale(found) ? found : null;
}

/** The first supported language in an "Accept-Language" header, by preference. */
export function preferredLocale(header: string | null | undefined): Locale {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag = "", ...parameters] = part.trim().toLowerCase().split(";");
      const q = parameters.map((p) => /^\s*q=([\d.]+)$/.exec(p)?.[1]).find(Boolean);
      return { language: tag.split("-")[0], quality: q === undefined ? 1 : Number(q) };
    })
    .filter(({ language, quality }) => isLocale(language) && quality > 0)
    .sort((a, b) => b.quality - a.quality);
  const first = wanted[0]?.language;
  return isLocale(first) ? first : DEFAULT_LOCALE;
}
