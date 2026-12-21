"use client";

import { useText } from "@/components/text-provider";
import { Progress } from "@/components/ui/progress";
import { percentOf } from "../domain/comparison";
import type { Tally } from "../domain/stats";

/** "5 of 12", and a percentage only when there are enough for one. */
export function useShare() {
  const { t } = useText();
  return (count: number, total: number) => {
    const percent = percentOf(count, total);
    const share = t("common.outOf", { count, total });
    return percent === null ? share : `${share} (${t("insights.percent", { value: percent })})`;
  };
}

/** The count says it all; the bar only makes it quicker to see. */
export function TallyBars({
  tally,
  label,
  bars = true,
}: {
  tally: Tally;
  label: (id: string) => string;
  /** Off when there are too few to compare. */
  bars?: boolean;
}) {
  const share = useShare();
  return (
    <ul className="mt-2 grid gap-2.5">
      {tally.items.map((item) => (
        <li key={item.id}>
          <span className="flex justify-between gap-4">
            <span className="min-w-0 break-words">{label(item.id)}</span>
            <span className="shrink-0 tabular-nums">{share(item.count, tally.answered)}</span>
          </span>
          {bars && (
            <Progress aria-hidden className="mt-1" value={(item.count / tally.answered) * 100} />
          )}
        </li>
      ))}
    </ul>
  );
}
