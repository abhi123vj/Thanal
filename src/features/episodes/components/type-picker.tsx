"use client";

import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { EPISODE_TYPES, type EpisodeType } from "../domain/episode";

export function TypePicker({
  value,
  onChange,
}: {
  value: EpisodeType;
  onChange: (value: EpisodeType) => void;
}) {
  const { t } = useText();
  return (
    <div role="group" aria-label={t("common.type")} className="flex flex-wrap gap-2">
      {EPISODE_TYPES.map((type) => (
        <Chip key={type} pressed={value === type} onClick={() => onChange(type)}>
          {t(`labels.type.${type}`)}
        </Chip>
      ))}
    </div>
  );
}
