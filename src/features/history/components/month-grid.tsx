"use client";

import { cn } from "cn";
import { type KeyboardEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useText } from "@/components/text-provider";
import { TODAY_CLASS } from "@/components/ui/picker-dialog";
import { useRecords } from "@/features/records/components/records-provider";
import { addDays, type LocalDate, type LocalMonth, monthOf, moveDay, startOfMonth } from "@/lib/dates";
import { buildMonth, type CalendarDay, lastCalendarDay, severityLevel } from "../domain/calendar";

/** Any Monday will do. */
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => addDays("2024-01-01", i));

/**
 * Drawn as a shape, so it also differs in greyscale and forced colours: filled
 * for migraine, a ring for other headache, and half of each for both.
 */
export function Mark({ type }: { type: NonNullable<CalendarDay["kind"]> }) {
  if (type === "both") {
    return (
      <svg aria-hidden viewBox="0 0 12 12" data-mark="both" className="size-3 shrink-0">
        <path d="M6 0a6 6 0 0 0 0 12z" className="fill-migraine" />
        <path d="M6 1.25a4.75 4.75 0 0 1 0 9.5" fill="none" strokeWidth="2.5" className="stroke-headache" />
      </svg>
    );
  }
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
        r={migraine ? 5.25 : 4.75}
        fill={migraine ? "currentColor" : "none"}
        stroke={migraine ? "var(--surface)" : "currentColor"}
        strokeWidth={migraine ? 1.5 : 2.5}
      />
    </svg>
  );
}

/** One to three bars. Their number says it, so no colour is needed. */
export function Bars({ level }: { level: number }) {
  return (
    <span aria-hidden data-level={level} className="flex h-1.5 gap-0.5">
      {Array.from({ length: level }, (_, i) => (
        <span key={i} className="h-1.5 w-2 rounded-full bg-text/80" />
      ))}
    </span>
  );
}

/**
 * A deeper tint for stronger pain, in the hue of the day's mark. Each day's
 * spoken label and the day's summary give the number. Index: severityLevel().
 */
const TINTS = {
  migraine: ["", "bg-migraine/16", "bg-migraine/28", "bg-migraine/42"],
  headache: ["", "bg-headache/16", "bg-headache/28", "bg-headache/42"],
} as const;

/**
 * How many episodes, when more than one: "2" to "9", then "9+", so a busy day
 * never overflows. Drawn by CSS: the spoken label says "2 episodes", and a
 * voice command is the date that starts it.
 */
function Count({ count }: { count: number }) {
  return (
    <span
      aria-hidden
      data-count={count > 9 ? "9+" : String(count)}
      className="rounded-full bg-surface px-1 text-sm leading-4 font-semibold tabular-nums before:content-[attr(data-count)]"
    />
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
  const text = useText();
  const { episodes, doses, checkIns } = useRecords();
  const lastDay = lastCalendarDay(today, episodes, doses, checkIns);
  const weeks = buildMonth(text, month, episodes, doses, lastDay, checkIns);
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
    // Each day shows how long it lasted only where the calendar is wide enough.
    <div className="@container">
    <table ref={grid} role="grid" aria-labelledby={labelledBy} className="w-full table-fixed">
      <thead>
        <tr>
          {WEEKDAYS.map((day) => (
            <th key={day} scope="col" className="py-1 text-sm font-normal text-text-muted">
              <span aria-hidden>{text.shortWeekday(day)}</span>
              <span className="sr-only">{text.weekdayName(day)}</span>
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
                      "relative flex h-13 w-full flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-transparent bg-clip-padding outline-none transition-colors duration-150 @min-[34rem]:h-16",
                      "focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-text-muted disabled:opacity-45",
                      // Selected keeps its tint, so the outline is the only change.
                      day.mark && TINTS[day.mark][severityLevel(day.severity ?? 0)],
                      day.date === selected
                        ? "border-primary-strong font-semibold shadow-soft"
                        : "enabled:hover:border-control/60",
                      day.date === selected && !day.mark && "bg-primary-soft",
                    )}
                  >
                    <span
                      className={cn(
                        "leading-6",
                        day.date === today && cn(TODAY_CLASS, "size-6"),
                      )}
                    >
                      {Number(day.date.slice(8))}
                    </span>
                    <span aria-hidden className="flex h-4 items-center gap-1">
                      {day.kind && <Mark type={day.kind} />}
                      {day.episodeCount > 1 && <Count count={day.episodeCount} />}
                    </span>
                  </button>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

/**
 * What the marks mean, in two short rows. `tinted` for a calendar whose days
 * take the pain tint; the public page's example has marks only.
 */
export function CalendarKey({ tinted = true }: { tinted?: boolean }) {
  const { t } = useText();
  const row = "flex flex-wrap items-center gap-x-4 gap-y-1.5";
  const item = "flex items-center gap-1.5";
  return (
    <div className="grid gap-1.5 px-3 pt-2 text-sm">
      <p className={row}>
        <span className={item}>
          <Mark type="migraine" /> {t("labels.type.migraine")}
        </span>
        <span className={item}>
          <Mark type="headache" /> {t("history.key.otherHeadache")}
        </span>
        {tinted && (
          <>
            <span className={item}>
              <Mark type="both" /> {t("history.key.both")}
            </span>
            <span className={item}>
              <span className="rounded-full border border-border bg-surface px-1 text-sm leading-4 font-semibold">2</span>
              {t("history.key.count")}
            </span>
          </>
        )}
      </p>
      {tinted && (
        <p className={row}>
          <span className="text-text-muted">{t("history.key.pain")}</span>
          {(["mild", "moderate", "severe"] as const).map((band, i) => (
            <span key={band} className={item}>
              <span aria-hidden className={cn("size-4 rounded", TINTS.migraine[i + 1])} />
              {t(`labels.severity.${band}`)}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
