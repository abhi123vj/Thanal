"use client";

import { OptionPicker } from "./option-picker";

/** The order is fixed while this stays mounted, so targets never move. */
export function SymptomPicker(props: {
  value: readonly string[];
  onChange: (ids: string[]) => void;
  initialCount?: number;
}) {
  return <OptionPicker kind="symptom" label="Symptoms" {...props} />;
}
