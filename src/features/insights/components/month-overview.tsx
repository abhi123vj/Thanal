"use client";

import { Card } from "@/components/ui/card";
import { useRecords } from "@/features/records/components/records-provider";
import { HEADACHE_DAYS } from "../domain/facts";
import { lastMonths } from "../domain/ranges";
import { episodeStats } from "../domain/stats";
import { useToday } from "./use-today";

/**
 * Home's "This month so far". Renders nothing when there are no episodes.
 * It must never import the chart library, even indirectly (NFR-3).
 */
export function MonthOverview() {
  const { episodes, checkIns } = useRecords();
  const today = useToday();
  if (episodes.length === 0) return null;
  const stats = episodeStats(episodes, lastMonths(1, today), checkIns);
  return (
    <Card aria-labelledby="month-overview">
      <h2 id="month-overview" className="font-semibold">
        This month so far
      </h2>
      {stats.headacheDays === 0 ? (
        <p className="mt-1 text-text-muted">Nothing recorded this month.</p>
      ) : (
        <dl className="mt-2 grid gap-1">
          {[
            { name: "Migraine days", value: stats.migraineDays },
            { name: HEADACHE_DAYS, value: stats.headacheDays },
            { name: "Episodes", value: stats.episodes },
          ].map(({ name, value }) => (
            <div key={name} className="flex items-baseline justify-between gap-4">
              <dt>{name}</dt>
              <dd className="text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
