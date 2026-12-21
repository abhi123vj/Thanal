"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { useSavedText } from "@/features/records/components/sync-status";
import { describePeriod, type Medication } from "../domain/medication";
import { DoseSheet } from "./dose-sheet";
import { type MedicationChange, MedicationSheet } from "./medication-sheet";

export function MedicationsPage() {
  const { t } = useText();
  return (
    <Page title={t("medication.title")} back={{ href: "/settings", label: t("nav.settings") }}>
      <MedicationList />
    </Page>
  );
}

export function MedicationList() {
  const { t } = useText();
  const { medications } = useRecords();
  const [logging, setLogging] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Medication>();
  const [done, setDone] = useState<{ id: string; name: string; change: MedicationChange } | null>(null);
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
            {t("medication.add")}
          </Button>
          <Button variant="outline" onClick={() => setLogging(true)}>
            {t("medication.logDose")}
          </Button>
        </div>
        <DoseSheet open={logging} onOpenChange={setLogging} />
        <p role="status" className="mt-2 text-sm text-text-muted wrap-anywhere empty:hidden">
          {done && `${t(`medication.${done.change}`, { name: done.name })} ${savedText}`}
        </p>
      </div>
      {active.length > 0 ? (
        <Rows medications={active} onEdit={edit} />
      ) : (
        <p className="text-text-muted">
          {t(archived.length > 0 ? "medication.noneInUse" : "medication.noneYet")}
        </p>
      )}
      {archived.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{t("common.archived")}</h2>
          <Rows medications={archived} onEdit={edit} />
        </section>
      )}
      <p className="text-sm text-text-muted">
        {t("medication.listNote")}
      </p>
      <MedicationSheet
        open={open}
        onOpenChange={setOpen}
        medication={editing}
        onDone={(id, name, change) => {
          setDone({ id, name, change });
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
  const text = useText();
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
                {[text.t(`labels.category.${m.category}`), m.usualDose, describePeriod(text, m)]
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
