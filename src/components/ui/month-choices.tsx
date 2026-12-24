"use client";

import { useText } from "@/components/text-provider";
import { addMonths, type LocalMonth } from "@/lib/dates";
import { choiceClass } from "./picker-dialog";

/** The twelve months of one year. Shared by the date field and History's calendar. */
export function MonthChoices({
  month,
  min,
  max,
  onChoose,
}: {
  /** Selected, and it decides the year. */
  month: LocalMonth;
  min: LocalMonth;
  max: LocalMonth;
  onChoose: (month: LocalMonth) => void;
}) {
  const text = useText();
  return (
    <div className="grid grid-cols-3 gap-2">
      {Array.from({ length: 12 }, (_, i) => addMonths(`${month.slice(0, 4)}-01`, i)).map((option) => (
        <button
          key={option}
          type="button"
          aria-label={text.month(option)}
          aria-pressed={option === month}
          disabled={option < min || option > max}
          className={choiceClass(option === month)}
          onClick={() => onChoose(option)}
        >
          {text.shortMonth(option)}
        </button>
      ))}
    </div>
  );
}
