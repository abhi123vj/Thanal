"use client";

import { Chip } from "@/components/ui/chip";
import { type Impact, IMPACT_LABELS, IMPACTS } from "../domain/episode";

/** Tapping the selected answer clears it, back to "not recorded". */
export function ImpactPicker({
  value,
  onChange,
}: {
  value: Impact | null;
  onChange: (value: Impact | null) => void;
}) {
  return (
    <div role="group" aria-label="Effect on daily activities" className="flex flex-col gap-2">
      {IMPACTS.map((impact) => (
        <Chip
          key={impact}
          pressed={value === impact}
          className="justify-start"
          onClick={() => onChange(value === impact ? null : impact)}
        >
          {IMPACT_LABELS[impact]}
        </Chip>
      ))}
    </div>
  );
}
