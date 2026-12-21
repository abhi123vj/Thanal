"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { isLocalDate, type LocalDate, localDateOf, localTimeOf, toInstant } from "@/lib/dates";

const STEPS = [
  { minutes: 30, label: "30 min earlier" },
  { minutes: 60, label: "1 h earlier" },
  { minutes: 120, label: "2 h earlier" },
];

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
  problem: (at: Date) => string | null;
  onPick: (at: Date, precision: "exact" | "approximate") => void;
  /** Tapping the chosen step again puts the first time back. */
  onReset: () => void;
  startOpen?: boolean;
}) {
  const [choosing, setChoosing] = useState(startOpen);
  const steps = from
    ? STEPS.map((s) => ({ ...s, at: new Date(from.getTime() - s.minutes * 60_000) })).filter(
        (s) => problem(s.at) === null,
      )
    : [];
  return (
    <div role="group" aria-label={label}>
      <div className="flex flex-wrap gap-2">
        {steps.map(({ label: step, at }) => {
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
          Choose a time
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
  problem: (at: Date) => string | null;
  onPick: (at: Date) => void;
}) {
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [error, setError] = useState<string | null>(null);

  function change(nextDate: string, nextTime: string) {
    setDate(nextDate);
    setTime(nextTime);
    // Half-typed: nothing to save or complain about yet.
    if (!isLocalDate(nextDate) || !nextTime) return setError(null);
    const at = toInstant(nextDate, nextTime, timeZone);
    const found = problem(at);
    setError(found && `${found} The saved time has not changed.`);
    if (!found) onPick(at);
  }
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 min-[22rem]:grid-cols-2">
      <Field label="Date">
        {(props) => (
          <input
            {...props}
            type="date"
            value={date}
            onChange={(e) => change(e.target.value, time)}
          />
        )}
      </Field>
      <Field label="Time" error={error}>
        {(props) => (
          <input
            {...props}
            type="time"
            value={time}
            onChange={(e) => change(date, e.target.value)}
          />
        )}
      </Field>
    </div>
  );
}
