"use client";

import { PageControls } from "@/components/page-controls";
import { useText } from "@/components/text-provider";
import { ProfileMenu } from "@/features/account/components/profile-menu";
import { useSession } from "@/features/auth/components/session-provider";
import { WeatherPill } from "@/features/weather/components/weather";
import { deviceTimeZone, localDateOf, localTimeOf } from "@/lib/dates";
import { firstName, greeting } from "../domain/home";

/**
 * Home's header (D-62): today's date beside the switches and the profile, the
 * greeting by name across the full width, and the weather under it. It follows `now`, which Home
 * moves on every minute and on return to the page.
 */
export function HomeHeader({ now, duringAttack }: { now: Date; duringAttack: boolean }) {
  const text = useText();
  const { t } = text;
  const session = useSession();
  const zone = deviceTimeZone();
  const today = localDateOf(now, zone);
  const hello = t(`home.greeting.${greeting(localTimeOf(now, zone))}`);
  const name = firstName(session?.displayName);

  return (
    <header className="mb-4 sm:mb-6">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <p className="min-w-0 text-text-muted">
          <time dateTime={today}>{text.weekday(today)}</time>
        </p>
        <div className="-mr-1 flex shrink-0 items-center gap-1 print:hidden">
          {/* Language and theme, as on every page ((app)/layout.tsx). */}
          <PageControls />
          <ProfileMenu />
        </div>
      </div>
      <h1 className="font-display text-[1.75rem] leading-tight break-words sm:text-[2rem] lg:text-[2.5rem] [:lang(ml)_&]:text-[1.6rem] lg:[:lang(ml)_&]:text-[2.1rem]">
        {name ? t("home.greetingNamed", { greeting: hello, name }) : hello}
      </h1>
      <div className="mt-2 flex min-w-0">
        <WeatherPill now={now} quiet={duringAttack} askOnOpen />
      </div>
    </header>
  );
}
