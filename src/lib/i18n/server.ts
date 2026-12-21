import "server-only";
import { cookies, headers } from "next/headers";
import { getText, type Locale, type Text } from ".";
import { type Clock, CLOCK_COOKIE, DEFAULT_CLOCK, isClock } from "./clock";
import { isLocale, LANGUAGE_COOKIE, preferredLocale } from "./language";

/** The person's choice, or else the first language their browser asks for. */
export async function requestLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return isLocale(chosen) ? chosen : preferredLocale((await headers()).get("accept-language"));
}

export async function requestClock(): Promise<Clock> {
  const chosen = (await cookies()).get(CLOCK_COOKIE)?.value;
  return isClock(chosen) ? chosen : DEFAULT_CLOCK;
}

export const requestText = async (): Promise<Text> =>
  getText(await requestLocale(), await requestClock());
