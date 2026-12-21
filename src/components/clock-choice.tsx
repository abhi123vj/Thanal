"use client";

import { useLanguage } from "@/components/text-provider";
import { Segmented } from "@/components/ui/segmented";
import { getText } from "@/lib/i18n";
import { CLOCKS } from "@/lib/i18n/clock";

/** 12-hour or 24-hour times, for Settings. Each option shows the same time its own way. */
export function ClockChoice({ labelledBy }: { labelledBy: string }) {
  const { text, setClock } = useLanguage();
  return (
    <Segmented
      name="clock"
      labelledBy={labelledBy}
      value={text.clock}
      onChange={setClock}
      options={CLOCKS.map((clock) => ({
        value: clock,
        label: text.t(`clock.${clock}`),
        example: getText(text.locale, clock).time("14:30"),
      }))}
    />
  );
}
