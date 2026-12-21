"use client";

import { Pill } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { DoseList } from "@/features/medications/components/dose-list";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { useRecords } from "@/features/records/components/records-provider";
import { formatMonth } from "@/lib/dates";
import { groupByMonth, loggedNames } from "../domain/doses";
import { type HistoryState, STEP } from "./history-state";
import { ShowMore } from "./show-more";

export function MedicationView({
  state: { medication, dosesShown },
  update,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
}) {
  const { doses, isComplete } = useRecords();
  const [logging, setLogging] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const names = loggedNames(doses);
  // The chosen name is gone once its last dose is changed or deleted.
  const name = medication !== null && names.includes(medication) ? medication : null;
  const found = name === null ? doses : doses.filter((d) => d.medicationName === name);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button onClick={() => setLogging(true)}>
          <Pill aria-hidden />
          Log medication
        </Button>
        <Link
          href="/settings/medications"
          className="inline-flex min-h-11 items-center text-primary-strong underline"
        >
          Manage your list
        </Link>
      </div>
      {doses.length === 0 ? (
        <p>{isComplete ? "No medication recorded." : "No medication on this device so far."}</p>
      ) : (
        <>
          <Field label="Medication">
            {(props) => (
              <select
                {...props}
                value={name ?? ""}
                onChange={(e) => update({ medication: e.target.value || null, dosesShown: STEP })}
              >
                <option value="">All</option>
                {names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            )}
          </Field>
          <p role="status" className="mt-3 font-medium">
            {found.length} {found.length === 1 ? "dose" : "doses"}
          </p>
          <div ref={list}>
            {groupByMonth(found.slice(0, dosesShown)).map((group) => (
              <section key={group.month} className="mt-4">
                <h2 className="mb-2 text-lg font-semibold">{formatMonth(group.month)}</h2>
                <DoseList doses={group.doses} />
              </section>
            ))}
          </div>
          <ShowMore
            list={list}
            shown={dosesShown}
            total={found.length}
            onChange={(shown) => update({ dosesShown: shown })}
          />
        </>
      )}
      <DoseSheet open={logging} onOpenChange={setLogging} />
    </>
  );
}
