import { Scale } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatDate, type LocalDate } from "@/lib/dates";
import { HEADACHE_DAYS } from "../domain/facts";
import { formatDays } from "../domain/ranges";
import type { MonthComparison } from "../domain/stats";

const MEASURES = [
  { key: "migraineDays", name: "Migraine days" },
  { key: "headacheDays", name: HEADACHE_DAYS },
  { key: "episodes", name: "Episodes" },
] as const;

/** Two figures side by side. Never says better or worse: that is not ours to judge. */
export function MonthComparisonCard({
  comparison: { current, previous, previousIsPartial },
  firstRecord,
}: {
  comparison: MonthComparison;
  firstRecord: LocalDate | null;
}) {
  const periods = previous ? [current, previous] : [current];
  return (
    <Card aria-labelledby="comparison">
      <SectionHeading id="comparison" title="This month and last month" icon={Scale} />
      <p className="mb-3 text-sm text-text-muted">
        {previous
          ? "The same days of each month, whatever range is chosen above."
          : "Nothing was recorded by this day last month, so there is nothing to compare with."}
        {previousIsPartial &&
          firstRecord &&
          ` Your first record is from ${formatDate(firstRecord)}, so last month is not complete.`}
      </p>
      <ul className="grid gap-x-8 gap-y-4 md:grid-cols-3">
        {MEASURES.map(({ key, name }) => {
          const most = Math.max(1, ...periods.map((p) => p[key]));
          return (
            <li key={key}>
              <p className="font-medium">{name}</p>
              {periods.map((p, i) => (
                <p key={p.range.from} className="mt-1 grid grid-cols-[5.5rem_1fr_2rem] items-center gap-2 text-sm">
                  <span>{formatDays(p.range)}</span>
                  <span aria-hidden className="h-3">
                    <span
                      className={`block h-full rounded-r ${i === 0 ? "bg-primary-strong/80" : "bg-control/80"}`}
                      style={{ width: `${(p[key] / most) * 100}%` }}
                    />
                  </span>{" "}
                  <span className="text-right font-semibold tabular-nums">{p[key]}</span>
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
