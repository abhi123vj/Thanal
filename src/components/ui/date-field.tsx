"use client";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useText } from "@/components/text-provider";
import {
  addDays, addMonths, deviceTimeZone, eachDay, endOfMonth, isLocalDate, type LocalDate,
  localDateOf, type LocalMonth, monthOf, moveDay, startOfMonth, weekdayOf,
} from "@/lib/dates";
import { parseDate } from "@/lib/i18n/typed";
import { Button } from "./button";
import { MonthChoices } from "./month-choices";
import { choiceClass, type ControlProps, PickerDialog, PickerInput, TODAY_CLASS } from "./picker-dialog";

/** Any Monday will do. */
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => addDays("2024-01-01", i));

/**
 * A date, typed or chosen from a calendar. `value` is YYYY-MM-DD, or "" when
 * empty. Typing gives "" with `partial` until it is a whole date. `min` and
 * `max` limit the calendar only: the form explains a typed date it refuses.
 */
export function DateField({
  value,
  min = "1900-01-01",
  max = "2100-12-31",
  clearable = false,
  onChange,
  ...control
}: ControlProps & {
  value: string;
  min?: LocalDate;
  max?: LocalDate;
  clearable?: boolean;
  onChange: (value: string, partial: boolean) => void;
}) {
  const text = useText();
  const { t } = text;
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const shown = isLocalDate(value) ? text.fieldDate(value) : "";
  const choose = (next: string) => {
    setTyped(null);
    setOpen(false);
    onChange(next, false);
  };
  return (
    <>
      <PickerInput
        {...control}
        icon={CalendarDays}
        value={typed ?? shown}
        placeholder={t("picker.chooseDate")}
        onChange={(event) => {
          const raw = event.target.value;
          const date = parseDate(text, raw);
          setTyped(raw);
          onChange(date ?? "", raw.trim() !== "" && date === null);
        }}
        // What could not be read stays, to be corrected.
        onBlur={() => typed !== null && (typed.trim() === "" || parseDate(text, typed)) && setTyped(null)}
        onOpen={() => setOpen(true)}
      />
      <PickerDialog open={open} onClose={() => setOpen(false)} title={t("picker.chooseDate")}>
        <Calendar value={isLocalDate(value) ? value : null} min={min} max={max} onChoose={choose} />
        {clearable && value && (
          <Button type="button" variant="ghost" className="mt-2 w-full text-primary-strong" onClick={() => choose("")}>
            {t("common.clear")}
          </Button>
        )}
      </PickerDialog>
    </>
  );
}

function Calendar({
  value,
  min,
  max,
  onChoose,
}: {
  value: LocalDate | null;
  min: LocalDate;
  max: LocalDate;
  onChoose: (date: LocalDate) => void;
}) {
  const text = useText();
  const { t } = text;
  const [today] = useState(() => localDateOf(new Date(), deviceTimeZone()));
  const within = (date: LocalDate) => (date < min ? min : date > max ? max : date);
  const [cursor, setCursor] = useState(() => within(value ?? today));
  const [months, setMonths] = useState(false);
  const grid = useRef<HTMLTableElement>(null);
  const heading = useId();
  const month = monthOf(cursor);
  const year = month.slice(0, 4);

  const show = (next: LocalMonth) => {
    const last = endOfMonth(next);
    const sameDay = `${next}-${cursor.slice(8)}`;
    setCursor(within(sameDay < last ? sameDay : last));
  };
  const step = months ? 12 : 1;
  const reaches = (count: number) => {
    const target = addMonths(month, count);
    return months
      ? target.slice(0, 4) >= min.slice(0, 4) && target.slice(0, 4) <= max.slice(0, 4)
      : target >= monthOf(min) && target <= monthOf(max);
  };

  function onKeyDown(event: KeyboardEvent, date: LocalDate) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = moveDay(date, event.key, max);
    if (!target) return;
    event.preventDefault();
    flushSync(() => setCursor(within(target)));
    grid.current?.querySelector<HTMLElement>(`[data-date="${within(target)}"]`)?.focus();
  }

  const first = startOfMonth(month);
  const cells: (LocalDate | null)[] = [
    ...Array.from({ length: weekdayOf(first) }, () => null),
    ...eachDay(first, endOfMonth(month)),
  ];
  // Always six weeks, so that nothing jumps between months.
  while (cells.length < 42) cells.push(null);
  const weeks = Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label={t(months ? "picker.previousYear" : "history.previousMonth")}
          disabled={!reaches(-step)}
          onClick={() => show(addMonths(month, -step))}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-expanded={months}
          aria-label={t("picker.chooseMonth", { month: text.month(month) })}
          className="rounded-full text-lg font-semibold"
          onClick={() => setMonths(!months)}
        >
          <span id={heading} aria-live="polite">{months ? year : text.month(month)}</span>
          <ChevronDown aria-hidden className={months ? "rotate-180" : undefined} />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label={t(months ? "picker.nextYear" : "history.nextMonth")}
          disabled={!reaches(step)}
          onClick={() => show(addMonths(month, step))}
        >
          <ChevronRight aria-hidden className="size-5" />
        </Button>
      </div>
      {months ? (
        <MonthChoices
          month={month}
          min={monthOf(min)}
          max={monthOf(max)}
          onChoose={(option) => {
            show(option);
            setMonths(false);
          }}
        />
      ) : (
        <table ref={grid} role="grid" aria-labelledby={heading} className="w-full table-fixed">
          <thead>
            <tr>
              {WEEKDAYS.map((day) => (
                <th key={day} scope="col" className="pb-1 text-sm font-normal text-text-muted">
                  <span aria-hidden>{text.shortWeekday(day)}</span>
                  <span className="sr-only">{text.weekdayName(day)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, i) => (
              <tr key={i} className="h-12">
                {week.map((day, j) => (
                  <td key={j} className="p-0.5">
                    {day && (
                      <button
                        type="button"
                        data-date={day}
                        data-autofocus={day === cursor || undefined}
                        aria-label={text.date(day)}
                        aria-pressed={day === value}
                        aria-current={day === today ? "date" : undefined}
                        disabled={day < min || day > max}
                        tabIndex={day === cursor ? 0 : -1}
                        className={choiceClass(day === value)}
                        onKeyDown={(event) => onKeyDown(event, day)}
                        onClick={() => onChoose(day)}
                      >
                        <span className={day === today ? TODAY_CLASS : undefined}>{Number(day.slice(8))}</span>
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!months && today >= min && today <= max && (
        <Button type="button" variant="outline" className="mt-2 w-full" onClick={() => onChoose(today)}>
          {t("picker.today")}
        </Button>
      )}
    </div>
  );
}
