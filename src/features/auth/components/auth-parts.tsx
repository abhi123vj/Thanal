"use client";

import { useText } from "@/components/text-provider";

export const title =
  "font-display text-[2.25rem] leading-[1.1] sm:text-[2.6rem] [:lang(ml)_&]:text-[1.9rem] [:lang(ml)_&]:leading-[1.35]";
export const card = "rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:p-7";

/** A quiet line between the two ways in. */
export function Or() {
  const { t } = useText();
  return (
    <p className="my-6 flex items-center gap-4 text-sm text-text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      {t("auth.or")}
    </p>
  );
}
