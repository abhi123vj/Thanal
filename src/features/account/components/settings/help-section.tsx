"use client";

import { ChevronDown } from "lucide-react";
import { LogoLockup } from "@/components/brand/logo";
import { useText } from "@/components/text-provider";
import { Group } from "./parts";

/** The same answers as on the front page, which signed-in people cannot open. */
const QUESTIONS = ["offline", "install", "cause"] as const;

export function HelpSection() {
  const { t } = useText();
  return (
    <div className="space-y-9">
      <Group title={t("landing.questions")}>
        {QUESTIONS.map((key) => (
          <details key={key} className="group">
            <summary className="-mx-3 flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-3 py-3 font-medium outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              {t(`landing.faq.${key}Q`)}
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-text-muted transition-transform duration-150 group-open:rotate-180"
              />
            </summary>
            <p className="pt-1 pb-5 text-text-muted">{t(`landing.faq.${key}A`)}</p>
          </details>
        ))}
      </Group>
      <Group title={t("settings.help.about")}>
        <div className="space-y-3 py-5">
          <p aria-hidden>
            <LogoLockup />
          </p>
          <p className="font-display text-xl leading-snug">{t("landing.nameTitle")}</p>
          <p className="text-text-muted">{t("landing.privacyAdvice")}</p>
          <p className="text-text-muted">{t("landing.footer")}</p>
        </div>
      </Group>
    </div>
  );
}
