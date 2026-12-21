"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SectionHeading } from "@/components/ui/section-heading";
import type { DateRange } from "../domain/ranges";
import type { Series } from "../domain/stats";
import { ChartLoading } from "./chart-loading";

const TrendChart = dynamic(() => import("./trend-chart").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <ChartLoading className="h-56 text-text-muted" />,
});

/** A measure of each episode over time, as a chart and as a table. */
export function TrendCard({
  title,
  icon,
  basis,
  empty,
  missing,
  series,
  range,
  ...chart
}: {
  title: string;
  icon: LucideIcon;
  /** What one dot is. */
  basis: string;
  empty: string;
  /** Says how many episodes are left out, and what they lack. */
  missing: (count: number) => string;
  series: Series;
  range: DateRange;
  max?: number;
  tick: (value: number) => string;
  format: (value: number) => string;
}) {
  const text = useText();
  const { t } = text;
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Card aria-labelledby={id}>
      <SectionHeading id={id} title={title} icon={icon} />
      {series.points.length === 0 ? (
        <p className="text-text-muted">{empty}</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-text-muted">
            {basis}
            {series.missing > 0 && ` ${missing(series.missing)}`}
          </p>
          <TrendChart
            label={t("insights.trendLabel", { title })}
            points={series.points}
            range={range}
            {...chart}
          />
          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="mt-1 -ml-4 text-primary-strong">
                {open ? t("insights.hideTable") : t("insights.showTable")}
                <ChevronDown
                  aria-hidden
                  className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{title}</caption>
                <thead className="border-b border-control">
                  <tr>
                    {[t("insights.started"), t("common.type"), title].map((name) => (
                      <th key={name} scope="col" className="py-2 pr-2 font-medium last:text-right">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {series.points.toReversed().map((p) => (
                    <tr key={p.id} className="border-b border-border">
                      <td className="py-2 pr-2">{text.date(p.date)}</td>
                      <td className="py-2 pr-2">{t(`labels.type.${p.type}`)}</td>
                      <td className="py-2 text-right tabular-nums">{chart.format(p.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CollapsibleContent>
          </Collapsible>
        </>
      )}
    </Card>
  );
}
