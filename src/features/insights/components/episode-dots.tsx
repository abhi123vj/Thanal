"use client";

import dynamic from "next/dynamic";
import { useText } from "@/components/text-provider";
import type { DateRange } from "../domain/ranges";
import type { Series } from "../domain/stats";
import { ChartLoading } from "./chart-loading";
import { FiguresTable } from "./figures-table";
import { ShowTable } from "./show-table";

// The only use of the chart library, loaded when someone opens this view.
const TrendChart = dynamic(() => import("./trend-chart").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <ChartLoading className="h-56" />,
});

/** A measure of each episode over time, as dots and as a table. */
export function EpisodeDots({
  title,
  series,
  ...chart
}: {
  title: string;
  series: Series;
  range: DateRange;
  max?: number;
  tick: (value: number) => string;
  format: (value: number) => string;
}) {
  const text = useText();
  const { t } = text;
  return (
    <>
      <TrendChart label={t("insights.trendLabel", { title })} points={series.points} {...chart} />
      <ShowTable>
        <FiguresTable
          caption={title}
          textColumns={2}
          head={[t("insights.started"), t("common.type"), title]}
          rows={series.points.toReversed().map((p) => ({
            key: p.id,
            cells: [text.date(p.date), t(`labels.type.${p.type}`), chart.format(p.value)],
          }))}
        />
      </ShowTable>
    </>
  );
}
