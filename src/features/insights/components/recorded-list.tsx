"use client";

import { useText } from "@/components/text-provider";
import { Progress } from "@/components/ui/progress";
import type { Insights } from "../domain/insights";
import { leftOutText } from "../domain/words";

/** How many episodes have each answer, so that every figure can be weighed. */
export function RecordedList({ insights: { stats, duration, recordedMedication } }: { insights: Insights }) {
  const text = useText();
  const { t } = text;
  const total = stats.episodes;
  const rows = [
    { key: "severity", count: stats.severity.count },
    { key: "duration", count: duration.count, why: leftOutText(text, duration) },
    { key: "locations", count: stats.locations.answered },
    { key: "symptoms", count: stats.symptoms.answered },
    { key: "medication", count: recordedMedication },
  ] as const;
  if (total === 0) return <p>{t("reports.noneStarted")}</p>;
  return (
    <ul className="grid gap-3">
      {rows.map((row) => (
        <li key={row.key} className="text-sm">
          <span className="flex justify-between gap-4">
            <span className="min-w-0">{t(`insights.recorded.${row.key}`)}</span>
            <span className="shrink-0 tabular-nums">
              {t("common.outOf", { count: row.count, total })}
            </span>
          </span>
          <Progress aria-hidden className="mt-1 h-1.5 print:hidden" value={(row.count / total) * 100} />
          {"why" in row && row.why && <span className="mt-1 block text-text-muted">{row.why}</span>}
        </li>
      ))}
    </ul>
  );
}
