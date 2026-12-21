"use client";

import { useId } from "react";
import { Bar, BarChart, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { useText } from "@/components/text-provider";
import type { MonthStats } from "../domain/stats";
import { coverageText, otherDays } from "./month-table";

const label = { fill: "var(--text)", fontSize: "0.875rem" };

/** Stripes, so the two kinds of day differ without colour. */
function Stripes({ id }: { id: string }) {
  return (
    <pattern
      id={id}
      width="5"
      height="5"
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(45)"
    >
      <rect width="2.5" height="5" fill="var(--headache)" />
    </pattern>
  );
}

function Key({ name, fill, children }: { name: string; fill: string; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <svg aria-hidden width="20" height="14">
        {children && <defs>{children}</defs>}
        <rect
          x="1"
          y="1"
          width="18"
          height="12"
          rx="2"
          fill={fill}
          stroke={children ? "var(--headache)" : fill}
        />
      </svg>
      {name}
    </li>
  );
}

/**
 * Months run downwards, so twelve of them fit a 320 px screen with every value
 * written beside its bar. The table below the chart is its text alternative.
 */
export function MonthChart({ months }: { months: readonly MonthStats[] }) {
  const text = useText();
  const { t } = text;
  const id = useId();
  const data = months.map((m) => ({
    month: m.month,
    migraine: m.migraineDays,
    other: otherDays(m),
  }));
  const notes = new Map(months.map((m) => [m.month, coverageText(text, m.coverage)]));
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Key name={t("insights.migraineDays")} fill="var(--migraine)" />
        <Key name={t("insights.otherHeadacheDays")} fill={`url(#${id}key)`}>
          <Stripes id={`${id}key`} />
        </Key>
      </ul>
      <div
        role="img"
        aria-label={t("insights.chartLabel")}
        style={{ height: months.length * 52 }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            accessibilityLayer={false}
            margin={{ top: 0, right: 32, bottom: 0, left: 0 }}
            barSize={14}
            barGap={2}
          >
            <defs>
              <Stripes id={`${id}bar`} />
            </defs>
            <XAxis type="number" hide domain={[0, "dataMax"]} />
            <YAxis
              type="category"
              dataKey="month"
              width={64}
              interval={0}
              tickLine={false}
              axisLine={{ stroke: "var(--control)" }}
              tick={({ x, y, payload }) => {
                const note = notes.get(String(payload.value));
                return (
                  <text x={Number(x) - 56} y={y} {...label}>
                    <tspan dy={note ? "-0.15em" : "0.35em"}>
                      {text.shortMonth(String(payload.value))}
                    </tspan>
                    {note && (
                      <tspan x={Number(x) - 56} dy="1.2em" fill="var(--text-muted)">
                        {note}
                      </tspan>
                    )}
                  </text>
                );
              }}
            />
            <Bar
              dataKey="migraine"
              fill="var(--migraine)"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              <LabelList dataKey="migraine" position="right" {...label} />
            </Bar>
            <Bar
              dataKey="other"
              fill={`url(#${id}bar)`}
              stroke="var(--headache)"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              <LabelList dataKey="other" position="right" {...label} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
