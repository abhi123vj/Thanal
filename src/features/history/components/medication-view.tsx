"use client";

import { Pill } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { categoryStats } from "@/features/insights/domain/stats";
import { DoseList } from "@/features/medications/components/dose-list";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { CATEGORIES, type Dose, EFFECTS } from "@/features/medications/domain/medication";
import { useRecords } from "@/features/records/components/records-provider";
import { groupByMonth, loggedNames } from "../domain/doses";
import { DateFilter } from "./date-filter";
import { type HistoryState, STEP } from "./history-state";
import { Select } from "./list-view";
import { ShowMore } from "./show-more";

export function MedicationView({
  state: { medication, category, dosesFrom, dosesTo, dosesShown },
  update,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
}) {
  const text = useText();
  const { t } = text;
  const { doses, isComplete } = useRecords();
  const [logging, setLogging] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const names = loggedNames(doses);
  const categories = CATEGORIES.filter((c) => doses.some((d) => d.category === c));
  // The chosen name or category is gone once its last dose is changed or deleted.
  const name = medication !== null && names.includes(medication) ? medication : null;
  const kind = category !== null && categories.includes(category) ? category : null;
  const found = doses.filter(
    (d) =>
      (name === null || d.medicationName === name) &&
      (kind === null || d.category === kind) &&
      (dosesFrom === null || d.takenDate >= dosesFrom) &&
      (dosesTo === null || d.takenDate <= dosesTo),
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button onClick={() => setLogging(true)}>
          <Pill aria-hidden />
          {t("home.logMedication")}
        </Button>
        <Link
          href="/settings/medications"
          className="inline-flex min-h-11 items-center text-primary-strong underline"
        >
          {t("history.manageList")}
        </Link>
      </div>
      {doses.length === 0 ? (
        <p>{isComplete ? t("history.noMedication") : t("history.noMedicationHere")}</p>
      ) : (
        <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <DateFilter
                from={dosesFrom}
                to={dosesTo}
                onChange={({ from, to }) =>
                  update({ dosesFrom: from, dosesTo: to, dosesShown: STEP })
                }
              />
              <Select
                label={t("history.medication")}
                any={t("common.all")}
                value={name}
                options={names.map((n) => ({ id: n, label: n }))}
                onChange={(next) => update({ medication: next, dosesShown: STEP })}
              />
              {categories.length > 1 && (
                <Select
                  label={t("medication.category")}
                  any={t("common.all")}
                  value={kind}
                  options={categories.map((c) => ({ id: c, label: t(`labels.category.${c}`) }))}
                  onChange={(next) => update({ category: next, dosesShown: STEP })}
                />
              )}
            </div>
            {found.length > 0 && <Usage doses={found} />}
          </div>
          <section aria-label={t("history.doses")} className="min-w-0">
            <p role="status" className="font-medium">
              {t("units.doses", { count: found.length })}
            </p>
            {found.length === 0 && (
              <p className="mt-2 text-text-muted">{t("history.noDoseMatch")}</p>
            )}
            <div ref={list}>
              {groupByMonth(found.slice(0, dosesShown)).map((group) => (
                <section key={group.month} className="mt-4">
                  <h2 className="mb-2 text-lg font-semibold">{text.month(group.month)}</h2>
                  <DoseList doses={group.doses} detailed />
                </section>
              ))}
            </div>
            <ShowMore
              list={list}
              shown={dosesShown}
              total={found.length}
              onChange={(shown) => update({ dosesShown: shown })}
            />
          </section>
        </div>
      )}
      <DoseSheet open={logging} onOpenChange={setLogging} />
    </>
  );
}

const EVERY_DAY = { from: "0000-01-01", to: "9999-12-31" };

/** How often each was taken and the person's own answers, by category. Never ranked. */
function Usage({ doses }: { doses: readonly Dose[] }) {
  const { t } = useText();
  return (
    <section aria-labelledby="usage" className="rounded-card bg-sunk p-4">
      <h2 id="usage" className="text-lg font-semibold">
        {t("history.usage")}
      </h2>
      {categoryStats(doses, EVERY_DAY).map(({ category, stats }) => (
        <div key={category} className="mt-3 border-t border-control/40 pt-2">
          <h3 className="flex flex-wrap justify-between gap-x-3 font-medium">
            {t(`labels.category.${category}`)}
            <span className="font-normal text-text-muted">
              {t("units.dosesOnDays", { doses: stats.doses, days: stats.days })}
            </span>
          </h3>
          <ul className="mt-1 space-y-2">
            {stats.medications.map((m) => (
              <li key={m.name}>
                <span className="flex flex-wrap justify-between gap-x-3">
                  <span className="min-w-0 wrap-anywhere">{m.name}</span>
                  {stats.medications.length > 1 && (
                    <span className="text-text-muted">
                      {t("units.dosesOnDays", { doses: m.doses, days: m.days })}
                    </span>
                  )}
                </span>
                <span className="block text-sm text-text-muted">
                  {t("insights.helpedCounts", {
                    counts: [
                      ...EFFECTS.toReversed().map((e) =>
                        t("insights.answerCount", {
                          answer: t(`labels.effect.${e}`),
                          count: m.effects[e],
                        }),
                      ),
                      t("insights.noAnswer", { count: m.effects.notRecorded }),
                    ].join(", "),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="mt-3 text-sm text-text-muted">{t("insights.medicationNote")}</p>
    </section>
  );
}
