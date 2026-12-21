"use client";

import { Chip } from "@/components/ui/chip";
import { EPISODE_TYPES, type EpisodeType, TYPE_LABELS } from "../domain/episode";

export function TypePicker({
  value,
  onChange,
}: {
  value: EpisodeType;
  onChange: (value: EpisodeType) => void;
}) {
  return (
    <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
      {EPISODE_TYPES.map((type) => (
        <Chip key={type} pressed={value === type} onClick={() => onChange(type)}>
          {TYPE_LABELS[type]}
        </Chip>
      ))}
    </div>
  );
}
