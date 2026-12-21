"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import type { LocalDate } from "@/lib/dates";
import {
  type DateRange, DEFAULT_MONTHS, lastMonths, RANGE_MONTHS, rangeError,
  type RangeMonths,
} from "../domain/ranges";

/** Whole months up to today, or two dates of the person's own. */
export function useRange(today: LocalDate) {
  const [months, setMonths] = useState<RangeMonths | null>(DEFAULT_MONTHS);
  const [chosen, setChosen] = useState<DateRange>(() => lastMonths(DEFAULT_MONTHS, today));
  const range = months === null ? chosen : lastMonths(months, today);
  return { months, setMonths, chosen, setChosen, range, error: rangeError(range, today) };
}

export function RangePicker({
  state: { months, setMonths, chosen, setChosen, range, error },
  today,
}: {
  state: ReturnType<typeof useRange>;
  today: LocalDate;
}) {
  const { t } = useText();
  return (
    <>
      <div role="group" aria-label={t("insights.range")} className="flex flex-wrap gap-2">
        {RANGE_MONTHS.map((option) => (
          <Chip key={option} pressed={option === months} onClick={() => setMonths(option)}>
            {t("units.months", { count: option })}
          </Chip>
        ))}
        <Chip
          pressed={months === null}
          onClick={() => {
            // Starts from the dates on screen.
            setChosen(range);
            setMonths(null);
          }}
        >
          {t("insights.chooseDates")}
        </Chip>
      </div>
      {months === null && (
        <div className="mt-3 grid gap-3 min-[26rem]:grid-cols-2">
          {(["from", "to"] as const).map((end) => (
            <Field
              key={end}
              label={end === "from" ? t("insights.firstDay") : t("insights.lastDay")}
              error={end === "to" && error ? t(`problems.${error}`) : null}
            >
              {(props) => (
                <input
                  {...props}
                  type="date"
                  max={today}
                  value={chosen[end]}
                  onChange={(e) => setChosen({ ...chosen, [end]: e.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
      )}
    </>
  );
}
