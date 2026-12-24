/**
 * How times are written: 2:30 PM or 14:30. A cookie like the language, so the
 * server's first paint is right and signing out keeps it (D-65).
 */
export const CLOCKS = ["12", "24"] as const;
export type Clock = (typeof CLOCKS)[number];
export const DEFAULT_CLOCK: Clock = "12";
export const CLOCK_COOKIE = "thanal-time-format";

export const isClock = (value: unknown): value is Clock =>
  (CLOCKS as readonly unknown[]).includes(value);

/** The choice in document.cookie, or null. */
export function clockIn(cookies: string | null | undefined): Clock | null {
  const found = new RegExp(`(?:^|;\\s*)${CLOCK_COOKIE}=([^;]*)`).exec(cookies ?? "")?.[1];
  return isClock(found) ? found : null;
}
