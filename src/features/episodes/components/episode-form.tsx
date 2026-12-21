"use client";

import { useId } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import type { LocalDate } from "@/lib/dates";
import type { Problem } from "@/lib/i18n";
import {
  END_KINDS,
  type EndKind,
  PARTIAL_TIME,
  type TimeErrors,
  type TimeForm,
} from "../domain/time-form";

/** Whether a change is complete, still being typed, or needs another field first. */
export type ChangeState = "done" | "typing" | "unfinished";

/** Inputs for start and end. The parent decides when to check and save them. */
export function TimeFields({
  form,
  errors,
  today,
  onChange,
}: {
  form: TimeForm;
  errors: TimeErrors;
  today: LocalDate;
  onChange: (form: TimeForm, state: ChangeState) => void;
}) {
  const { t } = useText();
  const id = useId();
  const onBlur =
    (timeKey: "startTime" | "endTime") => (event: React.FocusEvent<HTMLFieldSetElement>) => {
      const input = event.target;
      // A half-typed time in an empty input causes no change event.
      const time =
        input instanceof HTMLInputElement && input.type === "time" ? readTime(input) : form[timeKey];
      const next = time === form[timeKey] ? form : { ...form, [timeKey]: time };
      // Moving from the date to the time of one group is not the end of an edit.
      if (!event.currentTarget.contains(event.relatedTarget)) onChange(next, "done");
      else if (next !== form) onChange(next, "unfinished");
    };

  const chooseEnd = (end: EndKind) => {
    const endDate = end === "time" ? form.endDate || form.startDate : form.endDate;
    const isComplete =
      end === "ongoing" || end === "unknown" || (endDate && (end === "date" || form.endTime));
    onChange({ ...form, end, endDate }, isComplete ? "done" : "unfinished");
  };

  return (
    <div className="space-y-6">
      <fieldset onBlur={onBlur("startTime")}>
        <legend className="mb-2 text-lg font-semibold">{t("episode.start")}</legend>
        <DateAndTime
          name="start"
          date={form.startDate}
          time={form.startTime}
          approximate={form.startApproximate}
          dateError={errors.startDate}
          timeError={errors.startTime}
          timeHint={t("episode.dateOnlyHint")}
          today={today}
          onDate={(startDate) => onChange({ ...form, startDate }, "typing")}
          onTime={(startTime, state) => onChange({ ...form, startTime }, state)}
          onApproximate={(startApproximate) => onChange({ ...form, startApproximate }, "done")}
        />
      </fieldset>
      <fieldset onBlur={onBlur("endTime")}>
        <legend className="mb-2 text-lg font-semibold">{t("episode.end")}</legend>
        {END_KINDS.map((kind) => (
          <label key={kind} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name={id}
              checked={form.end === kind}
              onChange={() => chooseEnd(kind)}
              className="size-5 shrink-0 accent-primary-strong"
            />
            {t(`labels.end.${kind}`)}
          </label>
        ))}
        {(form.end === "time" || form.end === "date") && (
          <div className="mt-2">
            <DateAndTime
              name="end"
              date={form.endDate}
              time={form.end === "time" ? form.endTime : null}
              approximate={form.endApproximate}
              dateError={errors.endDate}
              timeError={errors.endTime}
              today={today}
              onDate={(endDate) => onChange({ ...form, endDate }, "typing")}
              onTime={(endTime, state) => onChange({ ...form, endTime }, state)}
              onApproximate={(endApproximate) =>
                onChange({ ...form, endApproximate }, form.endDate ? "done" : "unfinished")
              }
            />
          </div>
        )}
      </fieldset>
    </div>
  );
}

function DateAndTime({
  name,
  date,
  time,
  approximate,
  dateError,
  timeError,
  timeHint,
  today,
  onDate,
  onTime,
  onApproximate,
}: {
  name: "start" | "end";
  date: string;
  /** null when only a date is asked for. */
  time: string | null;
  approximate: boolean;
  dateError?: Problem;
  timeError?: Problem;
  timeHint?: string;
  today: LocalDate;
  onDate: (date: string) => void;
  onTime: (time: string, state: ChangeState) => void;
  onApproximate: (approximate: boolean) => void;
}) {
  const { t } = useText();
  return (
    <div className="space-y-3">
      <Field label={t(`episode.${name}Date`)} error={dateError && t(`problems.${dateError}`)}>
        {(props) => (
          <input
            {...props}
            type="date"
            min="1900-01-01"
            max={today}
            value={date}
            onChange={(event) => onDate(event.target.value)}
          />
        )}
      </Field>
      {time !== null && (
        <>
          <div className="flex items-start gap-2">
            <Field
              label={t(`episode.${name}Time`)}
              error={timeError && t(`problems.${timeError}`)}
              hint={time ? undefined : timeHint}
              className="min-w-0 flex-1"
            >
              {(props) => (
                <input
                  {...props}
                  type="time"
                  value={time === PARTIAL_TIME ? "" : time}
                  onChange={(event) => onTime(readTime(event.target), "typing")}
                />
              )}
            </Field>
            {name === "start" && time && time !== PARTIAL_TIME && (
              <Button
                type="button"
                variant="ghost"
                className="mt-7 px-3 text-primary-strong"
                aria-label={t("episode.clearStartTime")}
                onClick={() => onTime("", "done")}
              >
                {t("common.clear")}
              </Button>
            )}
          </div>
          {time && time !== PARTIAL_TIME && (
            <div
              role="group"
              aria-label={t(`episode.${name}Exactness`)}
              className="flex flex-wrap gap-2"
            >
              <Chip pressed={!approximate} onClick={() => onApproximate(false)}>
                {t("common.exact")}
              </Chip>
              <Chip pressed={approximate} onClick={() => onApproximate(true)}>
                {t("common.approximate")}
              </Chip>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const readTime = (input: HTMLInputElement) =>
  input.validity.badInput ? PARTIAL_TIME : input.value;

/** Asked in place, because a dialog would interrupt someone still choosing. */
export function LongEpisodeQuestion({ onConfirm }: { onConfirm: () => void }) {
  const { t } = useText();
  return (
    <div role="alert" className="mt-4 rounded-xl bg-info p-4">
      <p>{t("episode.longQuestion")}</p>
      <Button type="button" className="mt-3" onClick={onConfirm}>
        {t("episode.longConfirm")}
      </Button>
    </div>
  );
}
