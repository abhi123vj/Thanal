"use client";

import { useEffect, useState } from "react";
import type { Problem } from "@/lib/i18n";
import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import type { LocalDate } from "@/lib/dates";
import {
  type DateRange, DEFAULT_MONTHS, lastMonths, RANGE_MONTHS, rangeError,
  type RangeMonths,
} from "../domain/ranges";

type Kept = { months: RangeMonths | null; chosen: DateRange | null };
/**
 * The range last used, so that the report opens on the dates seen in Insights,
 * and an episode opened from there leads back to them. In memory only: dates
 * must not be in the address.
 */
let kept: Kept | null = null;
/** Dates chosen in History, for the Insights or Report it opens next. */
export function carryRange(range: DateRange): void {
  kept = { months: null, chosen: range };
}

/** Whole months up to today, or two dates of the person's own. */
export function useRange(today: LocalDate) {
  const [months, setMonths] = useState<RangeMonths | null>(() =>
    kept ? kept.months : DEFAULT_MONTHS,
  );
  const [chosen, setChosen] = useState<DateRange>(
    () => kept?.chosen ?? lastMonths(DEFAULT_MONTHS, today),
  );
  const range = months === null ? chosen : lastMonths(months, today);
  const error = rangeError(range, today);
  useEffect(() => {
    // Dates that cannot be used are not worth coming back to.
    if (!error) kept = { months, chosen };
  }, [months, chosen, error]);
  return { months, setMonths, chosen, setChosen, range, error };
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
        <RangeFields value={chosen} error={error} today={today} onChange={setChosen} />
      )}
    </>
  );
}

/** The first and last day of a range of the person's own. */
export function RangeFields({
  value,
  error,
  today,
  onChange,
}: {
  value: DateRange;
  error: Problem | null;
  today: LocalDate;
  onChange: (range: DateRange) => void;
}) {
  const { t } = useText();
  return (
    <div className="mt-3 grid gap-3 min-[26rem]:grid-cols-2">
      {(["from", "to"] as const).map((end) => (
        <Field
          key={end}
          label={end === "from" ? t("insights.firstDay") : t("insights.lastDay")}
          error={end === "to" && error ? t(`problems.${error}`) : null}
        >
          {(props) => (
            <DateField
              {...props}
              max={today}
              value={value[end]}
              onChange={(day) => onChange({ ...value, [end]: day })}
            />
          )}
        </Field>
      ))}
    </div>
  );
}
