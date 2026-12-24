"use client";

import { ListChecks } from "lucide-react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { type CustomOption, symptomLabel } from "@/features/options/domain/options";
import { countIn } from "../domain/breakdown";
import type { Insights } from "../domain/insights";
import { MIN_FOR_AVERAGE } from "../domain/stats";
import { monthName } from "../domain/words";
import { FiguresTable } from "./figures-table";
import { ShowTable } from "./show-table";
import { TallyBars } from "./tally-bars";

/** The most rows and months that a table can hold on a phone. */
const TOP = 6;
const MONTHS = 3;

export function SymptomsCard({
  insights: { symptoms, stats },
  customOptions,
}: {
  insights: Insights;
  customOptions: readonly CustomOption[];
}) {
  const text = useText();
  const { t } = text;
  const { all, migraine, other } = symptoms;
  const label = (id: string) => symptomLabel(text, id, customOptions);
  const outOf = (count: number, total: number) => t("common.outOf", { count, total });
  const enough = all.answered >= MIN_FOR_AVERAGE;
  const top = all.items.slice(0, TOP);
  const byType = enough && migraine.answered > 0 && other.answered > 0;
  const months = symptoms.months
    .filter((m) => m.tally.answered >= MIN_FOR_AVERAGE)
    .slice(-MONTHS);
  const byMonth = months.length > 1;
  return (
    <Card aria-labelledby="symptoms">
      <SectionHeading id="symptoms" title={t("episode.symptoms")} icon={ListChecks} />
      {all.answered === 0 ? (
        <p className="text-text-muted">{t("insights.noSymptoms")}</p>
      ) : (
        <>
          <p className="text-sm text-text-muted">
            {enough
              ? t("insights.symptomsNote", { count: all.answered, total: stats.episodes })
              : t("insights.symptoms.few", { count: all.answered })}{" "}
            {t("insights.symptoms.missing")}
          </p>
          <TallyBars tally={all} label={label} bars={enough} />
          {(byType || byMonth) && (
            <ShowTable kind="detail">
              <div className="grid gap-6">
                {byType && (
                  <FiguresTable
                    caption={t("insights.symptoms.byType")}
                    visibleCaption
                    head={[
                      t("insights.symptoms.symptom"), t("labels.type.migraine"),
                      t("insights.otherOrUnsure"),
                    ]}
                    rows={top.map(({ id }) => ({
                      key: id,
                      cells: [
                        label(id),
                        outOf(countIn(migraine, id), migraine.answered),
                        outOf(countIn(other, id), other.answered),
                      ],
                    }))}
                  />
                )}
                {byMonth && (
                  <div>
                    <FiguresTable
                      caption={t("insights.views.months")}
                      visibleCaption
                      head={[
                        t("insights.symptoms.symptom"),
                        ...months.map((m) => monthName(text, m.month)),
                      ]}
                      rows={top.map(({ id }) => ({
                        key: id,
                        cells: [
                          label(id),
                          ...months.map((m) => outOf(countIn(m.tally, id), m.tally.answered)),
                        ],
                      }))}
                    />
                    <p className="mt-2 text-sm text-text-muted">
                      {t("insights.symptoms.monthsNote")}
                    </p>
                  </div>
                )}
              </div>
            </ShowTable>
          )}
        </>
      )}
    </Card>
  );
}
