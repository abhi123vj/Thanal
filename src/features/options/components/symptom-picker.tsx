"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useRecords } from "@/features/records/components/records-provider";
import { symptomChoices, symptomLabel } from "../domain/symptoms";

/** The order is fixed while this stays mounted, so targets never move. */
export function SymptomPicker({
  value,
  onChange,
  initialCount = 6,
}: {
  value: readonly string[];
  onChange: (ids: string[]) => void;
  initialCount?: number;
}) {
  const { episodes, customOptions, profile } = useRecords();
  const [choices] = useState(() => {
    const offered = symptomChoices(episodes, customOptions, profile?.hiddenOptionIds ?? []);
    // Hidden or archived symptoms already on this record can still be removed.
    const extra = value
      .filter((id) => !offered.some((o) => o.id === id))
      .map((id) => ({ id, label: symptomLabel(id, customOptions) }));
    return [...offered, ...extra];
  });
  const [all, setAll] = useState(false);
  const shown = choices.filter((o, i) => all || i < initialCount || value.includes(o.id));
  return (
    <div role="group" aria-label="Symptoms" className="flex flex-wrap gap-2">
      {shown.map((o) => {
        const pressed = value.includes(o.id);
        return (
          <Chip
            key={o.id}
            pressed={pressed}
            onClick={() =>
              onChange(pressed ? value.filter((id) => id !== o.id) : [...value, o.id])
            }
          >
            {o.label}
          </Chip>
        );
      })}
      {shown.length < choices.length && (
        <Button variant="ghost" size="lg" onClick={() => setAll(true)}>
          More
        </Button>
      )}
    </div>
  );
}
