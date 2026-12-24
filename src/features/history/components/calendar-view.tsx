"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { MonthChoices } from "@/components/ui/month-choices";
import { episodeStats } from "@/features/insights/domain/stats";
import { useRecords } from "@/features/records/components/records-provider";
import { addMonths, endOfMonth, monthOf, startOfMonth } from "@/lib/dates";
import { hasOpenEpisode, hasSpreadSeverity, lastCalendarDay } from "../domain/calendar";
import { DayPanel } from "./day-panel";
import type { HistoryState } from "./history-state";
import { CalendarKey, MonthGrid } from "./month-grid";
import { useToday } from "./use-today";

const FIRST_MONTH = "1900-01";

export function CalendarView({
  state: { month, day: selected },
  update,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
}) {
  const text = useText();
  const { t } = text;
  const { episodes, doses, checkIns } = useRecords();
  const today = useToday();
  const lastMonth = monthOf(lastCalendarDay(today, episodes, doses, checkIns));
  const headingId = useId();
  // A new key makes the grid forget which day the arrow keys were on.
  const [jump, setJump] = useState(0);
  const [choosing, setChoosing] = useState(false);
  const step = choosing ? 12 : 1;
  const next = addMonths(month, step);
  const go = (to: string) =>
    update({ month: to > lastMonth ? lastMonth : to < FIRST_MONTH ? FIRST_MONTH : to });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
      {/* Wider than the text column, so that each day is 44 px at 320 px. */}
      <section aria-labelledby={headingId} className="-mx-3 rounded-card border border-border bg-surface shadow-soft py-2 sm:mx-0 sm:p-3">
        <div className="flex items-center gap-1 px-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t(choosing ? "picker.previousYear" : "history.previousMonth")}
            disabled={month <= FIRST_MONTH}
            onClick={() => go(addMonths(month, -step))}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <h2 id={headingId} aria-live="polite" className="min-w-0 flex-1 text-center text-lg font-semibold">
            <button
              type="button"
              aria-expanded={choosing}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
              onClick={() => setChoosing(!choosing)}
            >
              {choosing ? month.slice(0, 4) : text.month(month)}
              <ChevronDown aria-hidden className={`size-4 shrink-0 ${choosing ? "rotate-180" : ""}`} />
            </button>
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t(choosing ? "picker.nextYear" : "history.nextMonth")}
            disabled={choosing ? next.slice(0, 4) > lastMonth.slice(0, 4) : next > lastMonth}
            onClick={() => go(next)}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 pb-1">
          <MonthCounts month={month} />
          <Button
            variant="outline"
            onClick={() => {
              setJump(jump + 1);
              setChoosing(false);
              update({ month: monthOf(today), day: today });
            }}
          >
            {t("picker.today")}
          </Button>
        </div>
        {choosing ? (
          <div className="p-2">
            <MonthChoices
              month={month}
              min={FIRST_MONTH}
              max={lastMonth}
              onChoose={(chosen) => {
                go(chosen);
                setChoosing(false);
              }}
            />
          </div>
        ) : (
          <>
            <MonthGrid
              key={jump}
              month={month}
              today={today}
              selected={selected}
              labelledBy={headingId}
              onSelect={(day) => update({ day })}
              onMonth={(to) => update({ month: to })}
            />
            <CalendarKey />
            <div className="space-y-1 px-3 pt-2 text-sm text-text-muted">
              <p>{t("history.noMark")}</p>
              {hasSpreadSeverity(episodes, month) && <p>{t("history.spreadNote")}</p>}
              {hasOpenEpisode(episodes, month) && <p>{t("history.openNote")}</p>}
            </div>
          </>
        )}
      </section>
      {selected && monthOf(selected) === month ? (
        <DayPanel key={selected} date={selected} today={today} />
      ) : (
        <p className="text-text-muted">{t("history.selectDay")}</p>
      )}
    </div>
  );
}

/** "7 migraine days · 8 episodes". Episodes are those that started in the month. */
function MonthCounts({ month }: { month: string }) {
  const { t } = useText();
  const { episodes, checkIns } = useRecords();
  const stats = episodeStats(
    episodes,
    { from: startOfMonth(month), to: endOfMonth(month) },
    checkIns,
  );
  return (
    <p className="min-w-0 text-sm">
      {stats.headacheDays === 0
        ? t("history.monthNothing")
        : [
            t("units.migraineDays", { count: stats.migraineDays }),
            t("units.episodes", { count: stats.episodes }),
          ].join(" · ")}
    </p>
  );
}
