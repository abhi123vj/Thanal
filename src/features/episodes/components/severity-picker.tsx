"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Chip } from "@/components/ui/chip";
import { Slider } from "@/components/ui/slider";
import { severityText } from "../domain/describe";

/**
 * A slider and buttons for the same number (D-50). The buttons are easier to
 * hit during an attack; tapping the selected one clears it, back to "not
 * recorded".
 */
export function SeverityPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const text = useText();
  const { t } = text;
  const describe = (n: number) => severityText(text, n);
  /** Where the slider is while it moves. Saved only when it is let go. */
  const [moving, setMoving] = useState<number | null>(null);
  const shown = moving ?? value;
  const option = (n: number, className?: string) => (
    <Chip
      key={n}
      pressed={shown === n}
      aria-label={describe(n)}
      className={className}
      onClick={() => onChange(value === n ? null : n)}
    >
      {n === 0 ? t("labels.severity.none") : n}
    </Chip>
  );
  return (
    <div role="group" aria-label={t("episode.severity")}>
      {/* Its own line at a fixed height, so that nothing moves while sliding. */}
      <p aria-hidden data-severity className="text-lg font-semibold">
        {shown === null ? (
          <span className="font-normal text-text-muted">{t("common.notRecorded")}</span>
        ) : (
          describe(shown)
        )}
      </p>
      <Slider
        aria-label={t("episode.painLevel")}
        aria-valuetext={shown === null ? t("common.notRecorded") : describe(shown)}
        empty={shown === null}
        min={0}
        max={10}
        step={1}
        value={[shown ?? 0]}
        onValueChange={([next]) => setMoving(next ?? null)}
        onValueCommit={([next]) => {
          setMoving(null);
          if (next !== undefined && next !== value) onChange(next);
        }}
        // The browser took the touch over to scroll the page.
        onPointerCancel={() => setMoving(null)}
      />
      <div className="mt-2 grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => option(n, "gap-0.5 px-1"))}
      </div>
      <p className="my-2 text-sm text-text-muted">{t("episode.severityScale")}</p>
      {option(0)}
    </div>
  );
}
