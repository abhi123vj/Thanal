"use client";

import { Pill } from "lucide-react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { describeTaken } from "@/features/medications/domain/doses";
import {
  CATEGORIES, describePeriod, type Dose, type Effect, type Medication,
} from "@/features/medications/domain/medication";
import type { Text } from "@/lib/i18n";
import { medicationFacts } from "../domain/facts";
import type { Insights } from "../domain/insights";
import { within } from "../domain/stats";
import { monthName } from "../domain/words";
import { FactList } from "./fact-list";
import { FiguresTable } from "./figures-table";
import { ShowTable } from "./show-table";

const LATEST = 20;
const EFFECT_ORDER: Effect[] = ["good", "some", "none"];

/** MED-9: counts of the user's own answers, with the doses that have none. */
const effectsText = ({ t }: Text, effects: Record<Effect | "notRecorded", number>) =>
  [
    ...EFFECT_ORDER.map((e) =>
      t("insights.answerCount", { answer: t(`labels.effect.${e}`), count: effects[e] }),
    ),
    t("insights.noAnswer", { count: effects.notRecorded }),
  ].join(", ");

export function MedicationCard({
  insights: { medication, medicationMonths, range },
  doses,
  medications,
}: {
  insights: Insights;
  /** Newest first. */
  doses: readonly Dose[];
  medications: readonly Medication[];
}) {
  const text = useText();
  const { t } = text;
  /** MED-8, when the doses are all of one medication in the list. */
  const periodOf = (ids: readonly string[]) => {
    const found = ids.length === 1 && medications.find((m) => m.id === ids[0]);
    return found ? describePeriod(text, found) : null;
  };
  const taken = doses.filter((d) => within(d.takenDate, range));
  const categories = CATEGORIES.filter((c) => medication.categories[c].doses > 0);
  return (
    <Card aria-labelledby="medication">
      <SectionHeading id="medication" title={t("episode.medication")} icon={Pill} />
      {medication.doses === 0 ? (
        <p className="text-text-muted">{t("insights.noMedication")}</p>
      ) : (
        <>
          <FactList
            facts={[
              ...medicationFacts(text, medication),
              {
                name: t("insights.medicines.linked"),
                value: text.number(medication.episodes),
                basis: t("insights.medicines.linkedNote"),
              },
            ]}
          />
          <ul className="mt-3 text-sm">
            {categories.map((category) => (
              <li key={category}>
                {t("insights.medicines.category", {
                  category: t(`labels.category.${category}`),
                  use: t("units.dosesOnDays", medication.categories[category]),
                })}
              </li>
            ))}
            <li className="text-text-muted">{t("insights.medicines.dayNote")}</li>
          </ul>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {medication.medications.map((m) => (
              <li key={m.name} className="py-3">
                <span className="block font-medium break-words">{m.name}</span>
                <span className="block">
                  {t("units.dosesOnDays", { doses: m.doses, days: m.days })}
                </span>
                {[
                  periodOf(m.medicationIds),
                  m.amounts.length > 0 &&
                    t("insights.medicines.amounts", { amounts: m.amounts.join(", ") }),
                  m.episodes > 0 && t("insights.medicines.episodes", { count: m.episodes }),
                ].map(
                  (line) =>
                    line && (
                      <span key={line} className="block text-sm break-words text-text-muted">
                        {line}
                      </span>
                    ),
                )}
                <span className="block text-sm">
                  {t("insights.helpedCounts", { counts: effectsText(text, m.effects) })}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-text-muted">{t("insights.medicationNote")}</p>
          <ShowTable kind="detail">
            <div className="grid gap-6">
              {medicationMonths.length > 1 && (
                <div>
                  <FiguresTable
                    caption={t("insights.views.months")}
                    visibleCaption
                    head={[t("insights.month"), t("insights.medicines.days"), t("facts.doses")]}
                    rows={medicationMonths.map((m) => ({
                      key: m.month,
                      cells: [monthName(text, m.month), m.days, m.doses],
                    }))}
                  />
                  <p className="mt-2 text-sm text-text-muted">
                    {t("insights.medicines.monthsNote")}
                  </p>
                </div>
              )}
              <div>
                <FiguresTable
                  caption={t("insights.medicines.each")}
                  visibleCaption
                  textColumns={3}
                  head={[
                    t("insights.medicines.taken"), t("episode.medication"), t("common.didItHelp"),
                  ]}
                  rows={taken.slice(0, LATEST).map((d) => ({
                    key: d.id,
                    cells: [
                      describeTaken(text, d),
                      [d.medicationName, d.dose].filter(Boolean).join(", "),
                      d.effect ? t(`labels.effect.${d.effect}`) : t("common.notRecorded"),
                    ],
                  }))}
                />
                {taken.length > LATEST && (
                  <p className="mt-2 text-sm text-text-muted">
                    {t("insights.medicines.latest", { count: LATEST, total: taken.length })}
                  </p>
                )}
              </div>
            </div>
          </ShowTable>
        </>
      )}
    </Card>
  );
}
