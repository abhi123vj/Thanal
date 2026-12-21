"use client";

import { ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { ignoreSecondTap } from "@/features/episodes/components/second-tap";
import { useRecords } from "@/features/records/components/records-provider";
import { updateDose } from "../data/medications";
import { describeTaken } from "../domain/doses";
import { type Dose, EFFECT_LABELS, EFFECTS } from "../domain/medication";
import { DoseSheet } from "./dose-sheet";

/** Doses in the order given. Tapping one opens it for editing. */
export function DoseList({ doses }: { doses: readonly Dose[] }) {
  const [editing, setEditing] = useState<Dose>();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <ul className="space-y-2">
        {doses.map((d) => (
          <DoseRow
            key={d.id}
            dose={d}
            onOpen={() => {
              setEditing(d);
              setOpen(true);
            }}
          />
        ))}
      </ul>
      {editing && <DoseSheet open={open} onOpenChange={setOpen} dose={editing} />}
    </div>
  );
}

function DoseRow({ dose, onOpen }: { dose: Dose; onOpen: () => void }) {
  const { userId } = useRecords();
  const row = useRef<HTMLButtonElement>(null);
  return (
    <li className="rounded-card border border-border bg-surface shadow-soft">
      <button
        ref={row}
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium wrap-anywhere">{dose.medicationName}</span>
          <span className="block">{describeTaken(dose)}</span>
          <span className="block text-sm text-text-muted wrap-anywhere">
            {[
              dose.dose,
              dose.effect && `Did it help? ${EFFECT_LABELS[dose.effect]}`,
              dose.sideEffects && `Side effects: ${dose.sideEffects}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
      </button>
      {dose.effect === null && (
        <div
          role="group"
          aria-label={`Did it help? ${dose.medicationName}, ${describeTaken(dose)}`}
          className="-mt-3 flex items-center px-4 pb-1 text-sm"
        >
          <span aria-hidden className="mr-1 text-text-muted">
            Did it help?
          </span>
          {EFFECTS.map((effect) => (
            <button
              key={effect}
              type="button"
              className="min-h-11 min-w-11 rounded-md px-2 text-primary-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              onClick={(event) => {
                ignoreSecondTap(event);
                updateDose(userId, dose, { effect });
                // These buttons go away once answered.
                row.current?.focus({ preventScroll: true });
              }}
            >
              {EFFECT_LABELS[effect]}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
