"use client";

import { useText } from "@/components/text-provider";

export function SharedComputerNotice() {
  const { t } = useText();
  return <p className="mt-3 text-sm text-text-muted">{t("auth.sharedComputer")}</p>;
}
