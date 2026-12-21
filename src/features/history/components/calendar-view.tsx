"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { addMonths, formatMonth, type LocalDate, monthOf, startOfMonth } from "@/lib/dates";
import {
  buildMonth,
  type CalendarDay,
  hasOpenEpisode,
  hasSpreadSeverity,
  lastCalendarDay,
  moveDay,
  severityLevel,
} from "../domain/calendar";
import { DayPanel } from "./day-panel";
import type { HistoryState } from "./history-state";
import { useToday } from "./use-today";

const WEEKDAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

/** Drawn as a shape, so it also differs in greyscale and forced colours. */
function Mark({ type }: { type: NonNullable<CalendarDay["mark"]> }) {
  const migraine = type === "migraine";
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      data-mark={type}
      className={cn("size-3 shrink-0", migraine ? "text-migraine" : "text-headache")}
    >
      <circle
        cx="6"
        cy="6"
        r={migraine ? 6 : 4.75}
        fill={migraine ? "currentColor" : "none"}
        stroke={migraine ? "none" : "currentColor"}
        strokeWidth="2.5"
      />
    </svg>
  );
}

/** One to three bars. Their number says it, so no colour is needed. */
function Bars({ level }: { level: number }) {
  return (
    <span aria-hidden data-level={level} className="flex h-1 gap-0.5">
      {Array.from({ length: level }, (_, i) => (
        <span key={i} className="h-1 w-1.5 rounded-full bg-text" />
      ))}
    </span>
  );
}

export function CalendarView({
  state: { month, day: selected },
  update,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
}) {
  const { episodes, doses, checkIns } = useRecords();
  const today = useToday();
  const lastDay = lastCalendarDay(today, episodes, doses, checkIns);
  const weeks = buildMonth(month, episodes, doses, lastDay, checkIns);
  const headingId = useId();
  const grid = useRef<HTMLTableElement>(null);

  // One day takes part in the tab order; arrow keys reach the others.
  const [cursor, setCursor] = useState<LocalDate | null>(null);
  const tabStop =
    [cursor, selected, today].find((d) => d && monthOf(d) === month) ?? startOfMonth(month);

  function onKeyDown(event: KeyboardEvent, date: LocalDate) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = moveDay(date, event.key, lastDay);
    if (!target) return;
    event.preventDefault();
    flushSync(() => {
      setCursor(target);
      if (monthOf(target) !== month) update({ month: monthOf(target) });
    });
    grid.current?.querySelector<HTMLElement>(`[data-date="${target}"]`)?.focus();
  }

  return (
    <>
      {/* Wider than the text column, so that each day is 44 px at 320 px. */}
      <section aria-labelledby={headingId} className="-mx-3 rounded-2xl bg-surface shadow-soft py-2 sm:mx-0 sm:px-3">
        <div className="flex items-center justify-between px-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous month"
            onClick={() => update({ month: addMonths(month, -1) })}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <h2 id={headingId} aria-live="polite" className="text-lg font-semibold">
            {formatMonth(month)}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next month"
            disabled={month >= monthOf(lastDay)}
            onClick={() => update({ month: addMonths(month, 1) })}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </div>
        <table ref={grid} role="grid" aria-labelledby={headingId} className="w-full table-fixed">
          <thead>
            <tr>
              {WEEKDAYS.map((name) => (
                <th key={name} scope="col" className="py-1 text-sm font-normal text-text-muted">
                  <span aria-hidden>{name.slice(0, 3)}</span>
                  <span className="sr-only">{name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, i) => (
              <tr key={i}>
                {week.map((day, j) => (
                  <td key={j} className="p-0">
                    {day && (
                      <button
                        type="button"
                        data-date={day.date}
                        aria-label={day.label}
                        aria-pressed={day.date === selected}
                        aria-current={day.date === today ? "date" : undefined}
                        disabled={!day.selectable}
                        tabIndex={day.date === tabStop ? 0 : -1}
                        onKeyDown={(event) => onKeyDown(event, day.date)}
                        onClick={() => {
                          setCursor(day.date);
                          update({ day: day.date });
                        }}
                        className={cn(
                          "flex h-13 w-full flex-col items-center justify-center rounded-lg border-2 border-transparent outline-none",
                          "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:text-text-muted disabled:opacity-60",
                          day.date === selected && "border-primary bg-background",
                        )}
                      >
                        <span
                          className={cn(
                            "leading-6",
                            day.date === today && "font-bold underline underline-offset-4",
                          )}
                        >
                          {Number(day.date.slice(8))}
                        </span>
                        <span className="flex h-4 items-center gap-0.5 text-sm leading-4">
                          {day.mark && <Mark type={day.mark} />}
                          {day.episodeCount > 1 && day.episodeCount}
                        </span>
                        <Bars level={day.severity === null ? 0 : severityLevel(day.severity)} />
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-wrap gap-x-4 px-3 pt-2 text-sm">
          <li className="flex items-center gap-1.5">
            <Mark type="migraine" /> Migraine
          </li>
          <li className="flex items-center gap-1.5">
            <Mark type="headache" /> Other headache
          </li>
          {["Mild pain", "Moderate", "Severe"].map((name, i) => (
            <li key={name} className="flex items-center gap-1.5">
              <Bars level={i + 1} /> {name}
            </li>
          ))}
        </ul>
        {hasSpreadSeverity(episodes, month) && (
          <p className="px-3 pt-1 text-sm text-text-muted">
            An episode over several days shows its worst pain on each of them.
          </p>
        )}
        {hasOpenEpisode(episodes, month) && (
          <p className="px-3 pt-1 text-sm text-text-muted">
            An episode with no end date is marked on its start day only.
          </p>
        )}
      </section>
      {month !== monthOf(today) && (
        <Button
          variant="outline"
          className="mt-3 w-full"
          onClick={() => {
            setCursor(null);
            update({ month: monthOf(today) });
          }}
        >
          Back to this month
        </Button>
      )}
      {selected && monthOf(selected) === month ? (
        <DayPanel key={selected} date={selected} today={today} />
      ) : (
        <p className="mt-6 text-text-muted">Select a day to see what was recorded.</p>
      )}
    </>
  );
}
