"use client";

import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { STEP } from "./history-state";

/** Adds the next rows of a long list and moves focus to the first of them. */
export function ShowMore({
  list,
  shown,
  total,
  onChange,
}: {
  list: RefObject<HTMLElement | null>;
  shown: number;
  total: number;
  onChange: (shown: number) => void;
}) {
  const { t } = useText();
  if (shown >= total) return null;
  return (
    <div className="mt-4 text-center">
      <p className="mb-2 text-sm text-text-muted">
        {t("history.showing", { shown, total })}
      </p>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          flushSync(() => onChange(shown + STEP));
          list.current?.querySelectorAll("li")[shown]?.querySelector<HTMLElement>("a, button")?.focus();
        }}
      >
        {t("history.showMore")}
      </Button>
    </div>
  );
}
