"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { useSavedText } from "@/features/records/components/sync-status";
import { CATEGORY_LABELS, describePeriod, type Medication } from "../domain/medication";
import { DoseSheet } from "./dose-sheet";
import { MedicationSheet } from "./medication-sheet";

export function MedicationList() {
  const { medications } = useRecords();
  const [logging, setLogging] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Medication>();
  const [done, setDone] = useState<{ id: string; text: string } | null>(null);
  const savedText = useSavedText(done?.id ?? null);

  const active = medications.filter((m) => !m.archived);
  const archived = medications.filter((m) => m.archived);
  const edit = (medication?: Medication) => {
    setEditing(medication);
    setDone(null);
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => edit()}>
            Add medication
          </Button>
          <Button variant="outline" onClick={() => setLogging(true)}>
            Log a dose
          </Button>
        </div>
        <DoseSheet open={logging} onOpenChange={setLogging} />
        <p role="status" className="mt-2 text-sm text-text-muted wrap-anywhere empty:hidden">
          {done && `${done.text} ${savedText}`}
        </p>
      </div>
      {active.length > 0 ? (
        <Rows medications={active} onEdit={edit} />
      ) : (
        <p className="text-text-muted">
          {archived.length > 0 ? "No medications in use." : "No medications added yet."}
        </p>
      )}
      {archived.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Archived</h2>
          <Rows medications={archived} onEdit={edit} />
        </section>
      )}
      <p className="text-sm text-text-muted">
        Changing or archiving a medication does not change doses you already logged. They keep the
        name they were logged with.
      </p>
      <MedicationSheet
        open={open}
        onOpenChange={setOpen}
        medication={editing}
        onDone={(id, text) => {
          setDone({ id, text });
          setOpen(false);
        }}
      />
    </div>
  );
}

function Rows({
  medications,
  onEdit,
}: {
  medications: readonly Medication[];
  onEdit: (medication: Medication) => void;
}) {
  return (
    <ul className="space-y-2">
      {medications.map((m) => (
        <li key={m.id}>
          <button
            type="button"
            onClick={() => onEdit(m)}
            className="flex min-h-14 w-full items-center gap-3 rounded-card border border-border bg-surface shadow-soft p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-medium wrap-anywhere">{m.name}</span>
              <span className="block text-sm text-text-muted wrap-anywhere">
                {[CATEGORY_LABELS[m.category], m.usualDose, describePeriod(m)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
          </button>
        </li>
      ))}
    </ul>
  );
}
