"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import type { Episode } from "@/features/episodes/domain/episode";
import { useRecords } from "@/features/records/components/records-provider";
import { optionChoices, optionLabel, type OptionKind } from "../domain/options";

/** The IDs of this kind an episode uses, for ordering by use (D-09). */
export const usesOf = (kind: OptionKind) => (e: Episode): readonly string[] =>
  kind === "symptom"
    ? e.symptomIds
    : kind === "trigger"
      ? e.triggerIds
      : kind === "relief"
        ? e.reliefMethods.map((r) => r.id)
        : [];

/**
 * The order is fixed while this stays mounted, so targets never move. An option
 * that arrives later, such as one still loading, joins at the end.
 */
export function OptionPicker({
  kind,
  value,
  onChange,
  initialCount = 6,
}: {
  kind: OptionKind;
  value: readonly string[];
  onChange: (ids: string[]) => void;
  initialCount?: number;
}) {
  const text = useText();
  const { episodes, customOptions, profile } = useRecords();
  const offered = optionChoices(
    kind,
    episodes.map(usesOf(kind)),
    customOptions,
    profile?.hiddenOptionIds ?? [],
  );
  // Hidden or archived options already on this record can still be removed.
  const [choices, setChoices] = useState(() => [
    ...offered,
    ...value.filter((id) => !offered.includes(id)),
  ]);
  const late = offered.filter((id) => !choices.includes(id));
  if (late.length > 0) setChoices([...choices, ...late]);
  const [all, setAll] = useState(false);
  const shown = choices.filter((id, i) => all || i < initialCount || value.includes(id));
  return (
    <div
      role="group"
      aria-label={text.t(`options.titles.${kind}`)}
      className="flex flex-wrap gap-2"
    >
      {shown.map((choice) => {
        const pressed = value.includes(choice);
        return (
          <Chip
            key={choice}
            pressed={pressed}
            onClick={() =>
              onChange(pressed ? value.filter((id) => id !== choice) : [...value, choice])
            }
          >
            {optionLabel(text, kind, choice, customOptions)}
          </Chip>
        );
      })}
      {shown.length < choices.length && (
        <Button variant="ghost" size="lg" onClick={() => setAll(true)}>
          {text.t("common.more")}
        </Button>
      )}
    </div>
  );
}
