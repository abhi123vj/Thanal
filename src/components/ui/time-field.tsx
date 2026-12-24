"use client";

import { Clock, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { deviceTimeZone, type LocalTime, localTimeOf } from "@/lib/dates";
import { parseTime } from "@/lib/i18n/typed";
import { Button } from "./button";
import { choiceClass, type ControlProps, PickerDialog, PickerInput } from "./picker-dialog";

const DAY = 24 * 60;
const pad = (n: number) => String(n).padStart(2, "0");
const timeOf = (minutes: number): LocalTime => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const minutesOf = (time: LocalTime) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/**
 * A time, typed or chosen, in the person's own format. `value` is HH:MM, or ""
 * when empty. Typing gives "" with `partial` until it is a whole time.
 */
export function TimeField({
  value,
  clearable = false,
  onChange,
  ...control
}: ControlProps & {
  value: string;
  clearable?: boolean;
  onChange: (value: string, partial: boolean) => void;
}) {
  const text = useText();
  const { t } = text;
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const choose = (next: string) => {
    setTyped(null);
    setOpen(false);
    onChange(next, false);
  };
  return (
    <>
      <PickerInput
        {...control}
        icon={Clock}
        value={typed ?? (value && text.time(value))}
        placeholder={t("picker.chooseTime")}
        onChange={(event) => {
          const raw = event.target.value;
          const time = parseTime(raw);
          setTyped(raw);
          onChange(time ?? "", raw.trim() !== "" && time === null);
        }}
        // What could not be read stays, to be corrected.
        onBlur={() => typed !== null && (typed.trim() === "" || parseTime(typed)) && setTyped(null)}
        onOpen={() => setOpen(true)}
      />
      <PickerDialog open={open} onClose={() => setOpen(false)} title={t("picker.chooseTime")}>
        <TimeChoice value={value} onChoose={choose} />
        {clearable && value && (
          <Button type="button" variant="ghost" className="mt-1 w-full text-primary-strong" onClick={() => choose("")}>
            {t("common.clear")}
          </Button>
        )}
      </PickerDialog>
    </>
  );
}

/** Everything in view and tapped: nothing to scroll or spin with one hand. */
function TimeChoice({ value, onChoose }: { value: string; onChoose: (time: LocalTime) => void }) {
  const text = useText();
  const { t } = text;
  // Empty, it starts from now, which is seldom far from the answer.
  const [at, setAt] = useState(() =>
    minutesOf(value || localTimeOf(new Date(), deviceTimeZone())),
  );
  const hour = Math.floor(at / 60);
  const minute = at % 60;
  const twelve = text.clock === "12";
  const afternoon = hour >= 12;
  const hours = twelve
    ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => ({
        label: String(n),
        hour: (n % 12) + (afternoon ? 12 : 0),
      }))
    : Array.from({ length: 24 }, (_, n) => ({ label: pad(n), hour: n }));
  const move = (by: number) => setAt((at + by + DAY) % DAY);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-primary-soft p-2">
        <Button
          type="button" variant="ghost" size="icon" className="rounded-full hover:bg-surface"
          aria-label={t("picker.minuteLess")} onClick={() => move(-1)}
        >
          <Minus aria-hidden className="size-5" />
        </Button>
        <p aria-live="polite" className="font-display text-3xl tabular-nums">
          {text.time(timeOf(at))}
        </p>
        <Button
          type="button" variant="ghost" size="icon" className="rounded-full hover:bg-surface"
          aria-label={t("picker.minuteMore")} onClick={() => move(1)}
        >
          <Plus aria-hidden className="size-5" />
        </Button>
      </div>
      {twelve && (
        <div
          role="group"
          aria-label={t("picker.half")}
          className="grid grid-cols-2 gap-1 rounded-2xl border border-control p-1"
        >
          {[false, true].map((pm) => (
            <button
              key={String(pm)}
              type="button"
              aria-pressed={afternoon === pm}
              className={choiceClass(afternoon === pm)}
              onClick={() => setAt((at % (DAY / 2)) + (pm ? DAY / 2 : 0))}
            >
              {pm ? "PM" : "AM"}
            </button>
          ))}
        </div>
      )}
      <Choices label={t("picker.hour")}>
        {hours.map((option) => (
          <button
            key={option.hour}
            type="button"
            data-autofocus={option.hour === hour || undefined}
            aria-pressed={option.hour === hour}
            className={choiceClass(option.hour === hour)}
            onClick={() => setAt(option.hour * 60 + minute)}
          >
            {option.label}
          </button>
        ))}
      </Choices>
      <Choices label={t("picker.minutes")}>
        {Array.from({ length: 12 }, (_, i) => i * 5).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === minute}
            className={choiceClass(option === minute)}
            onClick={() => setAt(hour * 60 + option)}
          >
            {pad(option)}
          </button>
        ))}
      </Choices>
      <Button type="button" size="lg" className="w-full" onClick={() => onChoose(timeOf(at))}>
        {t("picker.use")}
      </Button>
    </div>
  );
}

function Choices({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p aria-hidden className="mb-1 text-sm text-text-muted">{label}</p>
      <div className="grid grid-cols-6 gap-1">{children}</div>
    </div>
  );
}
