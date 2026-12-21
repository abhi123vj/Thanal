"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import type { Episode } from "@/features/episodes/domain/episode";
import { useRecords } from "@/features/records/components/records-provider";
import { KIND_WORDS, optionChoices, optionLabel, type OptionKind } from "../domain/options";

/** The IDs of this kind an episode uses, for ordering by use (D-09). */
export const usesOf = (kind: OptionKind) => (e: Episode): readonly string[] =>
  kind === "symptom"
    ? e.symptomIds
    : kind === "trigger"
      ? e.triggerIds
      : kind === "relief"
        ? e.reliefMethods.map((r) => r.id)
        : [];

/** The order is fixed while this stays mounted, so targets never move. */
export function OptionPicker({
  kind,
  value,
  onChange,
  initialCount = 6,
  label,
}: {
  kind: OptionKind;
  value: readonly string[];
  onChange: (ids: string[]) => void;
  initialCount?: number;
  label?: string;
}) {
  const { episodes, customOptions, profile } = useRecords();
  const [choices] = useState(() => {
    const offered = optionChoices(
      kind,
      episodes.map(usesOf(kind)),
      customOptions,
      profile?.hiddenOptionIds ?? [],
    );
    // Hidden or archived options already on this record can still be removed.
    const extra = value
      .filter((id) => !offered.some((o) => o.id === id))
      .map((id) => ({ id, label: optionLabel(kind, id, customOptions) }));
    return [...offered, ...extra];
  });
  const [all, setAll] = useState(false);
  const shown = choices.filter((o, i) => all || i < initialCount || value.includes(o.id));
  const name = label ?? KIND_WORDS[kind].many.replace(/^./, (c) => c.toUpperCase());
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-2">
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
