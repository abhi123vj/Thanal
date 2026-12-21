"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, type LocalDate } from "@/lib/dates";
import { saveCheckIn } from "../data/check-ins";
import {
  type CheckInAnswers,
  checkInOn,
  CUSTOM_WORDS,
  FIELD_OF,
  QUESTIONS,
  SCALE,
  SCALES,
  type ScaleQuestion,
} from "../domain/check-in";

export const NO_ANSWERS: CheckInAnswers = {
  hadHeadache: null,
  hadMigraine: null,
  wellbeing: null,
  sleepQuality: null,
  stress: null,
  hydration: null,
  customFactors: {},
};

/**
 * CHK-2. Each answer is saved as it is tapped, like quick logging: there is no
 * save button to forget. Tapping the selected answer clears it.
 */
export function CheckInForm({ date }: { date: LocalDate }) {
  const { userId, checkIns, customOptions, profile } = useRecords();
  const stored = checkInOn(checkIns, date);
  // Fixed while open, so targets never move and quick taps build on each other.
  const [opened] = useState(() => {
    const shown = profile?.checkInFactorIds ?? [];
    const answered = Object.keys(stored?.customFactors ?? {});
    return {
      zone: stored?.timeZone ?? deviceTimeZone(),
      questions: QUESTIONS.filter((q) => shown.includes(q)),
      custom: customOptions.filter(
        (o) => o.kind === "check_in_factor" && (!o.archived || answered.includes(o.id)),
      ),
    };
  });
  const [answers, setAnswers] = useState<CheckInAnswers>(() => ({ ...NO_ANSWERS, ...stored }));

  function answer(changes: Partial<CheckInAnswers>) {
    saveCheckIn(userId, checkInOn(checkIns, date), date, opened.zone, changes);
    setAnswers((current) => ({ ...current, ...changes }));
  }
  const toggle = <T,>(current: T | null, next: T) => (current === next ? null : next);

  if (opened.questions.length === 0 && opened.custom.length === 0) {
    return <p>No questions are chosen. Choose some in Settings, under Daily check-in.</p>;
  }
  return (
    <div className="space-y-6">
      {opened.questions.includes("headache") && (
        <>
          <YesNo
            title="Did you have a headache?"
            value={answers.hadHeadache}
            onChange={(hadHeadache) => answer({ hadHeadache })}
          />
          <YesNo
            title="Did you have a migraine?"
            value={answers.hadMigraine}
            onChange={(hadMigraine) => answer({ hadMigraine })}
          />
        </>
      )}
      {opened.questions
        .filter((q): q is ScaleQuestion => q !== "headache")
        .map((q) => {
          const field = FIELD_OF[q];
          return (
            <Scale
              key={q}
              title={SCALES[q].title}
              words={SCALES[q].words}
              value={answers[field]}
              onChange={(value) => answer({ [field]: toggle(answers[field], value) })}
            />
          );
        })}
      {opened.custom.map((o) => (
        <Scale
          key={o.id}
          title={o.label}
          words={CUSTOM_WORDS}
          value={answers.customFactors[o.id] ?? null}
          onChange={(value) => {
            const { [o.id]: current = null, ...others } = answers.customFactors;
            const next = toggle(current, value);
            // The whole map is written, so a cleared answer disappears.
            answer({ customFactors: next === null ? others : { ...others, [o.id]: next } });
          }}
        />
      ))}
    </div>
  );
}

function YesNo({
  title,
  value,
  onChange,
}: {
  title: string;
  value: boolean | null;
  onChange: (value: boolean | null) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {[true, false].map((option) => (
          <Chip
            key={String(option)}
            pressed={value === option}
            onClick={() => onChange(value === option ? null : option)}
          >
            {option ? "Yes" : "No"}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

function Scale({
  title,
  words,
  value,
  onChange,
}: {
  title: string;
  words: readonly string[];
  value: number | null;
  onChange: (value: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium break-words">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {SCALE.map((n, i) => (
          <Chip key={n} pressed={value === n} onClick={() => onChange(n)}>
            {words[i]}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}
