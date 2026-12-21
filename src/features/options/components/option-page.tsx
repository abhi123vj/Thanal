"use client";

import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { OptionSettings } from "./option-settings";

export function OptionPage({ kind }: { kind: "symptom" | "trigger" | "relief" }) {
  const { t } = useText();
  return (
    <Page title={t(`options.titles.${kind}`)} back={{ href: "/settings?section=diary", label: t("settings.sections.diary.title") }}>
      {kind === "trigger" && <p className="mb-4 text-text-muted">{t("options.triggerNote")}</p>}
      <OptionSettings kind={kind} />
    </Page>
  );
}
