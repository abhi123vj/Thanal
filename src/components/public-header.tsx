"use client";

import Link from "next/link";
import { LogoLockup } from "@/components/brand/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { useText } from "@/components/text-provider";

/** The top of the sign-in pages: the way back to the front page, and the language. */
export function PublicHeader() {
  const { t } = useText();
  return (
    <header className="mx-auto flex w-full max-w-[40rem] items-center justify-between gap-2 px-4 pt-4">
      <Link
        href="/"
        aria-label={t("landing.frontPage")}
        className="inline-flex min-h-11 items-center rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <LogoLockup />
      </Link>
      <LanguageSwitch />
    </header>
  );
}
