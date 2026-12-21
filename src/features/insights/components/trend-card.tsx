"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SectionHeading } from "@/components/ui/section-heading";
import { TYPE_LABELS } from "@/features/episodes/domain/episode";
import { formatDate } from "@/lib/dates";
import { count } from "../domain/facts";
import type { DateRange } from "../domain/ranges";
import type { Series } from "../domain/stats";

const TrendChart = dynamic(() => import("./trend-chart").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <p className="h-56 text-text-muted">Loading the chart</p>,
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
  /** What the episodes that are left out lack. */
  missing: string;
  series: Series;
  range: DateRange;
  max?: number;
  tick: (value: number) => string;
  format: (value: number) => string;
}) {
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
            {series.missing > 0 && ` ${count(series.missing, "episode")} without ${missing} left out.`}
          </p>
          <TrendChart
            label={`${title}: a dot for each episode. The same figures can be shown as a table.`}
            points={series.points}
            range={range}
            {...chart}
          />
          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="mt-1 -ml-4 text-primary-strong">
                {open ? "Hide the table" : "Show as a table"}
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
                    {["Started", "Type", title].map((name) => (
                      <th key={name} scope="col" className="py-2 pr-2 font-medium last:text-right">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {series.points.toReversed().map((p) => (
                    <tr key={p.id} className="border-b border-border">
                      <td className="py-2 pr-2">{formatDate(p.date)}</td>
                      <td className="py-2 pr-2">{TYPE_LABELS[p.type]}</td>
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
