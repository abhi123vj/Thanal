import "server-only";
import { isLocale } from "@/lib/i18n/language";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

/**
 * The weather routes serve this site's pages only. A browser says where a
 * request comes from; other sites' pages are refused. This keeps the routes
 * from being an open relay for other websites, not from scripts.
 */
export function fromThisSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
}

export function localeOf(params: URLSearchParams): Locale {
  const value = params.get("lang");
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Answers stay in this browser only, and briefly. */
export const json = (body: unknown, status = 200, maxAge = 0) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": maxAge ? `private, max-age=${maxAge}` : "no-store" },
  });
