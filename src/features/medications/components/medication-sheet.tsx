"use client";

import { type FormEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useRecords } from "@/features/records/components/records-provider";
import { createMedication, updateMedication } from "../data/medications";
import type { Medication } from "../domain/medication";
import { CategoryPicker, NameField } from "./medication-fields";
import { useReturnFocus } from "./use-return-focus";

type Props = {
  /** Without one, adds a new medication. */
  medication?: Medication;
  onDone: (id: string, text: string) => void;
};

export function MedicationSheet({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const formId = useId();
  useReturnFocus(open);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={props.medication ? "Edit medication" : "Add medication"}
      footer={
        <Button type="submit" form={formId} size="lg" className="w-full">
          Save
        </Button>
      }
    >
      <MedicationForm id={formId} {...props} />
    </Sheet>
  );
}

function MedicationForm({ id, medication, onDone }: Props & { id: string }) {
  const { userId, medications } = useRecords();
  const finished = useRef(false);
  const [name, setName] = useState(medication?.name ?? "");
  const [category, setCategory] = useState(medication?.category ?? "acute");
  const [usualDose, setUsualDose] = useState(medication?.usualDose ?? "");
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (finished.current) return;
    if (!name.trim()) {
      setError("Enter a name.");
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    finished.current = true;
    const fields = { name: name.trim(), category, usualDose: usualDose.trim() || null };
    if (!medication) {
      const created = createMedication(userId, { ...fields, archived: false });
      return onDone(created.id, `${created.name} added.`);
    }
    const changes = Object.fromEntries(
      Object.entries(fields).filter(([key, value]) => value !== medication[key as keyof Medication]),
    );
    if (Object.keys(changes).length > 0) updateMedication(userId, medication, changes);
    onDone(medication.id, `${fields.name} updated.`);
  }

  return (
    <form id={id} noValidate onSubmit={submit} className="space-y-6">
      <NameField
        value={name}
        onChange={setName}
        error={error}
        medications={medications}
        exceptId={medication?.id}
      />
      <CategoryPicker value={category} onChange={setCategory} />
      <Field label="Usual dose" hint="Filled in for you when you log a dose.">
        {(props) => (
          <input
            {...props}
            type="text"
            autoComplete="off"
            maxLength={60}
            value={usualDose}
            onChange={(e) => setUsualDose(e.target.value)}
          />
        )}
      </Field>
      {medication && (
        <>
          <p className="text-sm text-text-muted">
            Doses you already logged keep the name, category and dose they were logged with.
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                if (finished.current) return;
                finished.current = true;
                const archived = !medication.archived;
                updateMedication(userId, medication, { archived });
                onDone(medication.id, `${medication.name} ${archived ? "archived" : "restored"}.`);
              }}
            >
              {medication.archived ? "Restore" : "Archive"}
            </Button>
            {!medication.archived && (
              <p className="mt-1 text-sm text-text-muted">
                It will not be offered when you log a dose. Past doses are kept, and you can
                restore it.
              </p>
            )}
          </div>
        </>
      )}
    </form>
  );
}
