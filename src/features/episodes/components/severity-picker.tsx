"use client";

import { Chip } from "@/components/ui/chip";
import { severityWord } from "../domain/episode";

/** Tapping the selected number clears it, back to "not recorded". */
export function SeverityPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const option = (n: number, className?: string) => (
    <Chip
      key={n}
      pressed={value === n}
      aria-label={n === 0 ? "No pain" : `${n}, ${severityWord(n)}`}
      className={className}
      onClick={() => onChange(value === n ? null : n)}
    >
      {n === 0 ? "No pain" : n}
    </Chip>
  );
  return (
    <div role="group" aria-label="Severity">
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => option(n, "gap-0.5 px-1"))}
      </div>
      <p className="my-2 text-sm text-text-muted">1–3 mild, 4–6 moderate, 7–10 severe</p>
      {option(0)}
    </div>
  );
}
