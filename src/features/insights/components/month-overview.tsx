"use client";

import { Activity } from "lucide-react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { useRecords } from "@/features/records/components/records-provider";
import type { LocalDate } from "@/lib/dates";
import { lastMonths } from "../domain/ranges";
import { episodeStats, firstRecordDate, monthlyStats, type MonthStats } from "../domain/stats";
import { useToday } from "./use-today";

const MONTHS = 6;

/**
 * Home's "This month so far". Renders nothing when there are no episodes.
 * It must never import the chart library, even indirectly (NFR-3).
 */
export function MonthOverview() {
  const { t } = useText();
  const { episodes, doses, checkIns } = useRecords();
  const today = useToday();
  if (episodes.length === 0) return null;
  const stats = episodeStats(episodes, lastMonths(1, today), checkIns);
  return (
    <Card aria-labelledby="month-overview">
      <SectionHeading id="month-overview" title={t("insights.thisMonth")} icon={Activity} />
      {stats.headacheDays === 0 ? (
        <p className="text-text-muted">{t("insights.nothingThisMonth")}</p>
      ) : (
        <dl className="grid gap-1">
          {[
            { name: t("insights.migraineDays"), value: stats.migraineDays },
            { name: t("insights.headacheDays"), value: stats.headacheDays },
            { name: t("insights.episodes"), value: stats.episodes },
          ].map(({ name, value }) => (
            <div key={name} className="flex items-baseline justify-between gap-4">
              <dt>{name}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Frequency
        months={monthlyStats(
          episodes,
          lastMonths(MONTHS, today),
          today,
          firstRecordDate(episodes, doses, checkIns),
          checkIns,
        )}
        today={today}
      />
    </Card>
  );
}

/** Migraine days in each month. Left out until there are two months to look at. */
function Frequency({ months, today }: { months: readonly MonthStats[]; today: LocalDate }) {
  const text = useText();
  const { t } = text;
  const recorded = months.filter((m) => m.coverage !== "none");
  if (recorded.length < 2) return null;
  const most = Math.max(1, ...recorded.map((m) => m.migraineDays ?? 0));
  return (
    <div className="mt-4 border-t border-border pt-4">
      <h3 id="frequency" className="mb-3 text-sm font-medium">
        {t("insights.lastMonths", { count: MONTHS })}
      </h3>
      <ul aria-labelledby="frequency" className="flex gap-2">
        {months.map((m) => {
          const days = m.migraineDays;
          const current = today.startsWith(m.month);
          return (
            <li key={m.month} className="flex flex-1 flex-col-reverse items-center text-center text-sm">
              <span className={current ? "font-semibold" : "text-text-muted"}>
                {text.shortMonth(m.month)}
              </span>
              <span className="sr-only">: </span>
              {days === null ? (
                <span className="text-text-muted">
                  <span aria-hidden>–</span>
                  <span className="sr-only">{t("insights.coverage.none")}</span>
                </span>
              ) : (
                <span className="flex w-full flex-col items-center">
                  <span className="tabular-nums">{days}</span>
                  <span
                    aria-hidden
                    className="mt-1 mb-1.5 min-h-0.5 w-full max-w-6 rounded-t bg-migraine"
                    style={{ height: `${(days / most) * 4}rem` }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
