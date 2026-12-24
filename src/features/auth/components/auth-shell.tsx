"use client";

import Link from "next/link";
import { LogoLockup } from "@/components/brand/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { useText } from "@/components/text-provider";
import { DimButton } from "@/features/landing/components/dim-button";
import { ProfileHead } from "@/features/landing/components/profile-head";

const focus = "rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring";
const QUIET = new Set(["temple_right"]);

/**
 * Sign-in, sign-up and reset: the front page's layout and drawing, so the
 * step from one to the other is not a change of brand. The form comes first in
 * the reading order; the drawing beside it is only on wide screens.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const { t } = useText();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex min-h-20 w-full max-w-[76rem] items-center justify-between gap-2 px-5 py-3 sm:px-8 lg:px-10">
        <Link href="/" aria-label={t("landing.frontPage")} className={`inline-flex min-h-11 shrink-0 items-center ${focus}`}>
          <LogoLockup />
        </Link>
        {/* The same two quiet icons as the front page's header. */}
        <div className="flex items-center">
          <LanguageSwitch compact />
          <DimButton />
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-[76rem] flex-1 gap-12 px-5 pt-4 pb-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-20 lg:px-10 lg:pt-8">
        <div className="w-full max-w-[28rem] lg:order-2 lg:justify-self-start">{children}</div>
        <aside className="hidden flex-col items-center rounded-[2rem] bg-sunk px-10 py-12 text-center lg:flex">
          <ProfileHead marked={QUIET} className="w-full max-w-[18rem]" />
          <p className="font-display mt-8 text-[1.75rem] leading-tight">{t("landing.nameTitle")}</p>
          <p className="mt-3 max-w-[26rem] text-text-muted">{t("landing.nameText")}</p>
        </aside>
      </div>
    </div>
  );
}
