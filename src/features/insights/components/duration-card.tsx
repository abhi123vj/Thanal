"use client";

import { Timer } from "lucide-react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { durationOf, type Episode } from "@/features/episodes/domain/episode";
import type { Insights } from "../domain/insights";
import { type DurationSpread, totalOf } from "../domain/spread";
import { episodeSeries } from "../domain/stats";
import { durationFacts, leftOutText } from "../domain/words";
import { EpisodeDots } from "./episode-dots";
import { FactList } from "./fact-list";
import { FiguresTable } from "./figures-table";
import { ShowTable } from "./show-table";
import { SplitBar, SplitKey } from "./split-bar";

const HOUR_MS = 3_600_000;
/** In hours, so that the scale has round numbers. */
const hoursOf = (e: Episode) => {
  const ms = durationOf(e);
  return ms === null ? null : ms / HOUR_MS;
};

export function DurationCard({
  insights: { duration, range },
  episodes,
}: {
  insights: Insights;
  episodes: readonly Episode[];
}) {
  const text = useText();
  const { t } = text;
  const leftOut = leftOutText(text, duration);
  const most = Math.max(...duration.bands.map(totalOf));
  return (
    <Card aria-labelledby="duration">
      <SectionHeading id="duration" title={t("insights.duration.title")} icon={Timer} />
      {duration.count === 0 ? (
        <p className="text-text-muted">
          {t("insights.duration.empty")} {leftOut}
        </p>
      ) : (
        <>
          <p className="mb-4 text-sm text-text-muted">
            {t("insights.duration.basis")} {leftOut}
          </p>
          <Tabs defaultValue="spread">
            <TabsList aria-label={t("insights.views.label")} className="mb-4 text-sm">
              {(["spread", "episodes"] as const).map((view) => (
                <TabsTrigger key={view} value={view}>
                  {t(`insights.views.${view}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="spread">
              <SplitKey unit="episodes" />
              <div role="img" aria-label={t("insights.duration.chart")} className="grid gap-2.5">
                {duration.bands.map((band) => (
                  <div
                    key={band.id}
                    data-band={band.id}
                    title={t("insights.where.split", { migraine: band.migraine, other: band.other })}
                    className="text-sm"
                  >
                    <span className="mb-1 flex justify-between gap-4">
                      <span>{t(`insights.duration.bands.${band.id}`)}</span>
                      <span className="font-semibold tabular-nums">{totalOf(band)}</span>
                    </span>
                    <SplitBar split={band} max={most} />
                  </div>
                ))}
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <FactList facts={durationFacts(text, duration)} />
              </div>
              <ShowTable>
                <DurationTable duration={duration} />
              </ShowTable>
            </TabsContent>
            <TabsContent value="episodes">
              <EpisodeDots
                title={t("insights.duration.title")}
                series={episodeSeries(episodes, range, hoursOf)}
                range={range}
                tick={(hours) => t("dates.hoursShort", { count: hours })}
                format={(hours) => text.duration(hours * HOUR_MS)}
              />
            </TabsContent>
          </Tabs>
        </>
      )}
    </Card>
  );
}

/** Also used in the report. */
export function DurationTable({ duration: { bands, episodes, count } }: { duration: DurationSpread }) {
  const { t } = useText();
  return (
    <FiguresTable
      caption={t("insights.duration.title")}
      head={[
        t("insights.duration.title"), t("labels.type.migraine"), t("insights.otherOrUnsure"),
        t("common.all"),
      ]}
      rows={[
        ...bands.map((b) => ({
          key: b.id,
          cells: [t(`insights.duration.bands.${b.id}`), b.migraine, b.other, totalOf(b)],
        })),
        ...(episodes > count
          ? [{ key: "missing", cells: [t("common.notRecorded"), "", "", episodes - count] }]
          : []),
      ]}
    />
  );
}
