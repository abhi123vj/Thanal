"use client";

import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { type Impact, IMPACTS } from "../domain/episode";

/** Tapping the selected answer clears it, back to "not recorded". */
export function ImpactPicker({
  value,
  onChange,
}: {
  value: Impact | null;
  onChange: (value: Impact | null) => void;
}) {
  const { t } = useText();
  return (
    <div role="group" aria-label={t("episode.impactLabel")} className="flex flex-col gap-2">
      {IMPACTS.map((impact) => (
        <Chip
          key={impact}
          pressed={value === impact}
          className="justify-start"
          onClick={() => onChange(value === impact ? null : impact)}
        >
          {t(`labels.impact.${impact}`)}
        </Chip>
      ))}
    </div>
  );
}
