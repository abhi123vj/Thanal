"use client";

import { Gauge } from "lucide-react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { severityText } from "@/features/episodes/domain/describe";
import type { Episode } from "@/features/episodes/domain/episode";
import type { Insights } from "../domain/insights";
import { episodeSeries } from "../domain/stats";
import { type SeveritySpread, totalOf } from "../domain/spread";
import { monthName } from "../domain/words";
import { EpisodeDots } from "./episode-dots";
import { FiguresTable } from "./figures-table";
import { ShowTable } from "./show-table";
import { SplitBar, SplitKey } from "./split-bar";

export function SeverityCard({
  insights: { severity, range },
  episodes,
}: {
  insights: Insights;
  episodes: readonly Episode[];
}) {
  const text = useText();
  const { t } = text;
  const missing = severity.episodes - severity.count;
  return (
    <Card aria-labelledby="pain">
      <SectionHeading id="pain" title={t("insights.pain.title")} icon={Gauge} />
      {severity.count === 0 ? (
        <p className="text-text-muted">{t("insights.pain.empty")}</p>
      ) : (
        <>
          <p className="mb-4 text-sm text-text-muted">
            {t("insights.pain.basis")}
            {missing > 0 && ` ${t("insights.pain.missing", { count: missing })}`}
          </p>
          <Tabs defaultValue="spread">
            <TabsList aria-label={t("insights.views.label")} className="mb-4 text-sm">
              {(["spread", "episodes", "months"] as const).map((view) => (
                <TabsTrigger key={view} value={view}>
                  {t(`insights.views.${view}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="spread">
              <SplitKey unit="episodes" />
              <SeverityColumns severity={severity} />
              <TypeAverages severity={severity} />
              <ShowTable>
                <SeverityTable severity={severity} />
              </ShowTable>
            </TabsContent>
            <TabsContent value="episodes">
              <EpisodeDots
                title={t("insights.pain.title")}
                series={episodeSeries(episodes, range, (e) => e.painPeak)}
                range={range}
                max={10}
                tick={String}
                format={(n) => severityText(text, n)}
              />
            </TabsContent>
            <TabsContent value="months">
              <SeverityMonths severity={severity} />
              <p className="mt-2 text-sm text-text-muted">{t("insights.pain.monthsNote")}</p>
            </TabsContent>
          </Tabs>
        </>
      )}
    </Card>
  );
}

/** Eleven columns, 0 to 10, each with its number of episodes on top. */
function SeverityColumns({ severity: { scores } }: { severity: SeveritySpread }) {
  const text = useText();
  const { t } = text;
  const max = Math.max(...scores.map(totalOf));
  const band = "border-t border-control px-0.5 pt-1 text-center text-xs text-text-muted";
  return (
    <div role="img" aria-label={t("insights.pain.chart")}>
      <div className="grid grid-cols-11 gap-0.5 sm:gap-1.5">
        {scores.map((s) => (
          <div
            key={s.score}
            data-score={s.score}
            title={t("common.labelled", {
              label: severityText(text, s.score),
              value: t("insights.where.split", { migraine: s.migraine, other: s.other }),
            })}
            className="flex min-w-0 flex-col text-center text-sm tabular-nums"
          >
            <span className="flex h-36 flex-col justify-end border-b border-control pt-1">
              {totalOf(s) > 0 && <span className="font-semibold">{totalOf(s)}</span>}
              <span
                className="mx-auto block w-full max-w-6"
                style={{ height: `${(totalOf(s) / max) * 7.25}rem` }}
              >
                <SplitBar split={s} max={totalOf(s) || 1} vertical />
              </span>
            </span>
            <span className="pt-1">{s.score}</span>
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-11 gap-0.5 sm:gap-1.5">
        <span />
        <span className={`${band} col-span-3`}>{t("labels.severity.mild")}</span>
        <span className={`${band} col-span-3`}>{t("labels.severity.moderate")}</span>
        <span className={`${band} col-span-4`}>{t("labels.severity.severe")}</span>
      </div>
    </div>
  );
}

function TypeAverages({ severity: { types } }: { severity: SeveritySpread }) {
  const { t } = useText();
  // With one kind only, it would repeat the overall average.
  if (types.migraine.count === 0 || types.other.count === 0) return null;
  return (
    <div className="mt-4 text-sm">
      <h3 className="font-medium">{t("insights.pain.byType")}</h3>
      <dl>
        {(["migraine", "other"] as const).map((type) => {
          const { count, average } = types[type];
          return (
            <div key={type} className="flex justify-between gap-4 border-b border-border py-1.5">
              <dt>{type === "migraine" ? t("labels.type.migraine") : t("insights.otherOrUnsure")}</dt>
              <dd className="text-right">
                {average === null ? (
                  <span className="text-text-muted">
                    {t("insights.pain.fewByType", { count })}
                  </span>
                ) : (
                  <>
                    <span className="font-semibold tabular-nums">{average.toFixed(1)}</span>{" "}
                    ({t("units.episodes", { count })})
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/** Also used in the report. */
export function SeverityTable({ severity }: { severity: SeveritySpread }) {
  const text = useText();
  const { t } = text;
  const missing = severity.episodes - severity.count;
  return (
    <FiguresTable
      caption={t("insights.pain.title")}
      head={[
        t("episode.severity"), t("labels.type.migraine"), t("insights.otherOrUnsure"), t("common.all"),
      ]}
      rows={[
        ...severity.scores
          .filter((s) => totalOf(s) > 0)
          .map((s) => ({
            key: String(s.score),
            cells: [
              s.score === 0 ? `0, ${severityText(text, 0)}` : severityText(text, s.score),
              s.migraine, s.other, totalOf(s),
            ],
          })),
        ...(missing > 0
          ? [{ key: "missing", cells: [t("common.notRecorded"), "", "", missing] }]
          : []),
      ]}
    />
  );
}

export function SeverityMonths({ severity: { months } }: { severity: SeveritySpread }) {
  const text = useText();
  const { t } = text;
  const blank = (
    <>
      <span aria-hidden>–</span>
      <span className="sr-only">{t("insights.comparison.tooFew")}</span>
    </>
  );
  return (
    <FiguresTable
      caption={`${t("insights.pain.title")}, ${t("insights.views.months")}`}
      head={[
        t("insights.month"), t("insights.pain.average"), t("insights.pain.highest"),
        t("insights.pain.recordedIn"),
      ]}
      rows={months.map((m) => ({
        key: m.month,
        cells: [
          monthName(text, m.month),
          m.average === null ? blank : m.average.toFixed(1),
          m.max ?? blank,
          t("common.outOf", { count: m.count, total: m.episodes }),
        ],
      }))}
    />
  );
}
