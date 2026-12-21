"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { addMonths, monthOf } from "@/lib/dates";
import { hasOpenEpisode, hasSpreadSeverity, lastCalendarDay } from "../domain/calendar";
import { DayPanel } from "./day-panel";
import type { HistoryState } from "./history-state";
import { CalendarKey, MonthGrid } from "./month-grid";
import { useToday } from "./use-today";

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
  const lastDay = lastCalendarDay(today, episodes, doses, checkIns);
  const headingId = useId();
  // A new key makes the grid forget which day the arrow keys were on.
  const [jump, setJump] = useState(0);

  return (
    <>
      {/* Wider than the text column, so that each day is 44 px at 320 px. */}
      <section aria-labelledby={headingId} className="-mx-3 rounded-card border border-border bg-surface shadow-soft py-2 sm:mx-0 sm:px-3">
        <div className="flex items-center justify-between px-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("history.previousMonth")}
            onClick={() => update({ month: addMonths(month, -1) })}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <h2 id={headingId} aria-live="polite" className="text-lg font-semibold">
            {text.month(month)}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("history.nextMonth")}
            disabled={month >= monthOf(lastDay)}
            onClick={() => update({ month: addMonths(month, 1) })}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </div>
        <MonthGrid
          key={jump}
          month={month}
          today={today}
          selected={selected}
          labelledBy={headingId}
          onSelect={(day) => update({ day })}
          onMonth={(next) => update({ month: next })}
        />
        <CalendarKey />
        {hasSpreadSeverity(episodes, month) && (
          <p className="px-3 pt-1 text-sm text-text-muted">
            {t("history.spreadNote")}
          </p>
        )}
        {hasOpenEpisode(episodes, month) && (
          <p className="px-3 pt-1 text-sm text-text-muted">
            {t("history.openNote")}
          </p>
        )}
      </section>
      {month !== monthOf(today) && (
        <Button
          variant="outline"
          className="mt-3 w-full"
          onClick={() => {
            setJump(jump + 1);
            update({ month: monthOf(today) });
          }}
        >
          {t("history.thisMonth")}
        </Button>
      )}
      {selected && monthOf(selected) === month ? (
        <DayPanel key={selected} date={selected} today={today} />
      ) : (
        <p className="mt-6 text-text-muted">{t("history.selectDay")}</p>
      )}
    </>
  );
}
