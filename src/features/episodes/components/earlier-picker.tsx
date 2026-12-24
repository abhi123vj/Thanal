"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import { TimeField } from "@/components/ui/time-field";
import { isLocalDate, type LocalDate, localDateOf, localTimeOf, toInstant } from "@/lib/dates";
import type { Problem } from "@/lib/i18n";

const STEPS = [30, 60, 120];

/** Moves a start or an end back. Saves on tap, or once a typed time is valid. */
export function EarlierPicker({
  label,
  from,
  current,
  fallbackDate,
  timeZone,
  problem,
  onPick,
  onReset,
  startOpen = false,
}: {
  label: string;
  /** What "earlier" is relative to. null when no time is known. */
  from: Date | null;
  current: Date | null;
  /** The day to start from when there is no current time. */
  fallbackDate: LocalDate;
  timeZone: string;
  problem: (at: Date) => Problem | null;
  onPick: (at: Date, precision: "exact" | "approximate") => void;
  /** Tapping the chosen step again puts the first time back. */
  onReset: () => void;
  startOpen?: boolean;
}) {
  const text = useText();
  const [choosing, setChoosing] = useState(startOpen);
  const steps = from
    ? STEPS.map((minutes) => ({
        step: text.t("quickLog.earlier", { duration: text.duration(minutes * 60_000) }),
        at: new Date(from.getTime() - minutes * 60_000),
      })).filter(
        (s) => problem(s.at) === null,
      )
    : [];
  return (
    <div role="group" aria-label={label}>
      <div className="flex flex-wrap gap-2">
        {steps.map(({ step, at }) => {
          const pressed = !choosing && current?.getTime() === at.getTime();
          return (
            <Chip
              key={step}
              pressed={pressed}
              onClick={() => {
                setChoosing(false);
                if (pressed) onReset();
                else onPick(at, "approximate");
              }}
            >
              {step}
            </Chip>
          );
        })}
        <Chip pressed={choosing} onClick={() => setChoosing(!choosing)}>
          {text.t("quickLog.chooseTime")}
        </Chip>
      </div>
      {choosing && (
        <ChosenTime
          date={current ? localDateOf(current, timeZone) : fallbackDate}
          time={current ? localTimeOf(current, timeZone) : ""}
          timeZone={timeZone}
          problem={problem}
          onPick={(at) => onPick(at, "exact")}
        />
      )}
    </div>
  );
}

function ChosenTime({
  timeZone,
  problem,
  onPick,
  ...initial
}: {
  date: LocalDate;
  time: string;
  timeZone: string;
  problem: (at: Date) => Problem | null;
  onPick: (at: Date) => void;
}) {
  const { t } = useText();
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => localDateOf(new Date(), timeZone));

  function change(nextDate: string, nextTime: string) {
    setDate(nextDate);
    setTime(nextTime);
    // Half-typed: nothing to save or complain about yet.
    if (!isLocalDate(nextDate) || !nextTime) return setError(null);
    const at = toInstant(nextDate, nextTime, timeZone);
    const found = problem(at);
    setError(found && t("quickLog.timeUnchanged", { problem: t(`problems.${found}`) }));
    if (!found) onPick(at);
  }
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 min-[22rem]:grid-cols-2">
      <Field label={t("common.date")}>
        {(props) => (
          <DateField {...props} max={today} value={date} onChange={(next) => change(next, time)} />
        )}
      </Field>
      <Field label={t("common.time")} error={error}>
        {(props) => (
          <TimeField {...props} value={time} onChange={(next) => change(date, next)} />
        )}
      </Field>
    </div>
  );
}
