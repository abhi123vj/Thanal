"use client";

import { type FormEvent, useId, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useRecords } from "@/features/records/components/records-provider";
import { createMedication, updateMedication } from "../data/medications";
import { localDateOf, deviceTimeZone } from "@/lib/dates";
import type { Problem } from "@/lib/i18n";
import { type Medication, periodProblem } from "../domain/medication";
import { CategoryPicker, NameField } from "./medication-fields";
import { useReturnFocus } from "./use-return-focus";

/** What was done, as the name of its message. */
export type MedicationChange = "added" | "updated" | "isArchived" | "isRestored";

type Props = {
  /** Without one, adds a new medication. */
  medication?: Medication;
  onDone: (id: string, name: string, change: MedicationChange) => void;
};

export function MedicationSheet({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useText();
  const formId = useId();
  useReturnFocus(open);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t(props.medication ? "medication.edit" : "medication.add")}
      footer={
        <Button type="submit" form={formId} size="lg" className="w-full">
          {t("common.save")}
        </Button>
      }
    >
      <MedicationForm id={formId} {...props} />
    </Sheet>
  );
}

function MedicationForm({ id, medication, onDone }: Props & { id: string }) {
  const { t } = useText();
  const { userId, medications } = useRecords();
  const finished = useRef(false);
  const [name, setName] = useState(medication?.name ?? "");
  const [category, setCategory] = useState(medication?.category ?? "acute");
  const [usualDose, setUsualDose] = useState(medication?.usualDose ?? "");
  const [startedOn, setStartedOn] = useState(medication?.startedOn ?? "");
  const [stoppedOn, setStoppedOn] = useState(medication?.stoppedOn ?? "");
  const [unnamed, setUnnamed] = useState(false);
  const [dateProblem, setDateProblem] = useState<Problem | null>(null);
  const [today] = useState(() => localDateOf(new Date(), deviceTimeZone()));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (finished.current) return;
    if (!name.trim()) {
      setUnnamed(true);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    const problem = periodProblem(startedOn || null, stoppedOn || null, today);
    if (problem) {
      setDateProblem(problem);
      event.currentTarget.querySelector<HTMLInputElement>("[data-field=period] input")?.focus();
      return;
    }
    finished.current = true;
    const fields = {
      name: name.trim(),
      category,
      usualDose: usualDose.trim() || null,
      startedOn: startedOn || null,
      stoppedOn: stoppedOn || null,
    };
    if (!medication) {
      const created = createMedication(userId, { ...fields, archived: false });
      return onDone(created.id, created.name, "added");
    }
    const changes = Object.fromEntries(
      Object.entries(fields).filter(([key, value]) => value !== medication[key as keyof Medication]),
    );
    if (Object.keys(changes).length > 0) updateMedication(userId, medication, changes);
    onDone(medication.id, fields.name, "updated");
  }

  return (
    <form id={id} noValidate onSubmit={submit} className="space-y-6">
      <NameField
        value={name}
        onChange={setName}
        error={unnamed ? t("problems.enterName") : null}
        medications={medications}
        exceptId={medication?.id}
      />
      <CategoryPicker value={category} onChange={setCategory} />
      <Field label={t("medication.usualDose")} hint={t("medication.usualDoseHint")}>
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
      <fieldset data-field="period">
        <legend className="mb-1 font-medium">{t("medication.period")}</legend>
        <p className="mb-2 text-sm text-text-muted">
          {t("medication.periodNote")}
        </p>
        <div className="grid gap-3 min-[26rem]:grid-cols-2">
          <Field label={t("medication.startedOn")}>
            {(props) => (
              <DateField
                {...props}
                clearable
                max={today}
                value={startedOn}
                onChange={(value) => {
                  setStartedOn(value);
                  setDateProblem(null);
                }}
              />
            )}
          </Field>
          <Field label={t("medication.stoppedOn")} error={dateProblem && t(`problems.${dateProblem}`)}>
            {(props) => (
              <DateField
                {...props}
                clearable
                max={today}
                value={stoppedOn}
                onChange={(value) => {
                  setStoppedOn(value);
                  setDateProblem(null);
                }}
              />
            )}
          </Field>
        </div>
      </fieldset>
      {medication && (
        <>
          <p className="text-sm text-text-muted">
            {t("medication.pastDosesNote")}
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
                onDone(medication.id, medication.name, archived ? "isArchived" : "isRestored");
              }}
            >
              {t(medication.archived ? "common.restore" : "common.archive")}
            </Button>
            {!medication.archived && (
              <p className="mt-1 text-sm text-text-muted">
                {t("medication.archiveNote")}
              </p>
            )}
          </div>
        </>
      )}
    </form>
  );
}
