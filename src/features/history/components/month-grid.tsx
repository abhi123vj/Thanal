"use client";

import { cn } from "cn";
import { type KeyboardEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRecords } from "@/features/records/components/records-provider";
import { type LocalDate, type LocalMonth, monthOf, startOfMonth } from "@/lib/dates";
import { buildMonth, type CalendarDay, lastCalendarDay, moveDay, severityLevel } from "../domain/calendar";

const WEEKDAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

/** Drawn as a shape, so it also differs in greyscale and forced colours. */
export function Mark({ type }: { type: NonNullable<CalendarDay["mark"]> }) {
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
export function Bars({ level }: { level: number }) {
  return (
    <span aria-hidden data-level={level} className="flex h-1 gap-0.5">
      {Array.from({ length: level }, (_, i) => (
        <span key={i} className="h-1 w-1.5 rounded-full bg-text" />
      ))}
    </span>
  );
}

/** The days of one month. Used by History, and by Home for the current month. */
export function MonthGrid({
  month,
  today,
  selected = null,
  labelledBy,
  onSelect,
  onMonth,
}: {
  month: LocalMonth;
  today: LocalDate;
  selected?: LocalDate | null;
  labelledBy: string;
  onSelect: (day: LocalDate) => void;
  /** Left out, the arrow keys stay in this month. */
  onMonth?: (month: LocalMonth) => void;
}) {
  const { episodes, doses, checkIns } = useRecords();
  const lastDay = lastCalendarDay(today, episodes, doses, checkIns);
  const weeks = buildMonth(month, episodes, doses, lastDay, checkIns);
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
    if (monthOf(target) !== month && !onMonth) return;
    flushSync(() => {
      setCursor(target);
      if (monthOf(target) !== month) onMonth?.(monthOf(target));
    });
    grid.current?.querySelector<HTMLElement>(`[data-date="${target}"]`)?.focus();
  }

  return (
    <table ref={grid} role="grid" aria-labelledby={labelledBy} className="w-full table-fixed">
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
                      onSelect(day.date);
                    }}
                    className={cn(
                      "flex h-13 w-full flex-col items-center justify-center rounded-xl border-2 border-transparent outline-none enabled:hover:bg-primary-soft",
                      "focus-visible:ring-[3px] focus-visible:ring-ring disabled:text-text-muted disabled:opacity-60",
                      day.date === selected && "border-primary-strong bg-primary",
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
  );
}

/** What the marks mean. */
export function CalendarKey() {
  return (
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
  );
}
