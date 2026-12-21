"use client";

import {
  CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from "recharts";
import { useText } from "@/components/text-provider";
import { addDays, daysBetween, eachMonth, monthOf, startOfMonth } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import type { DateRange } from "../domain/ranges";
import type { SeriesPoint } from "../domain/stats";

type Plotted = SeriesPoint & { x: number };

/** Filled for migraine and a ring for the rest, as in the calendar. */
const SERIES = [
  { name: "labels.type.migraine", migraine: true },
  { name: "insights.otherOrUnsure", migraine: false },
] as const;

function Dot({ cx = 0, cy = 0, migraine }: { cx?: number; cy?: number; migraine: boolean }) {
  return (
    <g>
      {/* Larger than the mark, so that it is easy to point at. */}
      <circle cx={cx} cy={cy} r={14} fill="transparent" />
      <circle cx={cx} cy={cy} r={7} fill="var(--surface)" />
      <circle
        cx={cx}
        cy={cy}
        r={migraine ? 5 : 4}
        fill={migraine ? "var(--migraine)" : "var(--surface)"}
        stroke={migraine ? "none" : "var(--headache)"}
        strokeWidth={2.5}
      />
    </g>
  );
}

/** Month starts, or weeks within a short range. At most six, to fit 320 px. */
function ticksOf(text: Text, { from, to }: DateRange) {
  const length = daysBetween(from, to);
  const months = eachMonth(monthOf(from), monthOf(to))
    .map((month) => ({ x: daysBetween(from, startOfMonth(month)), text: text.shortMonth(month) }))
    .filter(({ x }) => x >= 0);
  if (months.length >= 3) {
    const step = Math.ceil(months.length / 6);
    return months.filter((_, i) => i % step === 0);
  }
  const step = Math.max(1, Math.ceil(length / 4));
  return Array.from({ length: Math.floor(length / step) + 1 }, (_, i) => ({
    x: i * step,
    text: text.shortDate(addDays(from, i * step)),
  }));
}

/**
 * One dot for each episode. Not joined by a line, which would suggest values
 * between them. The table that goes with it has the same figures.
 */
export function TrendChart({
  label,
  points,
  range,
  max,
  tick,
  format,
}: {
  label: string;
  points: readonly SeriesPoint[];
  range: DateRange;
  /** The top of the scale. Left out, it follows the data. */
  max?: number;
  tick: (value: number) => string;
  format: (value: number) => string;
}) {
  const words = useText();
  const { t } = words;
  const ticks = ticksOf(words, range);
  const text = { fill: "var(--text-muted)", fontSize: "0.875rem" };
  const plotted: Plotted[] = points.map((p) => ({ ...p, x: daysBetween(range.from, p.date) }));
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {SERIES.map(({ name, migraine }) => (
          <li key={name} className="flex items-center gap-1.5">
            <svg aria-hidden width="16" height="16">
              <Dot cx={8} cy={8} migraine={migraine} />
            </svg>
            {t(name)}
          </li>
        ))}
      </ul>
      <div role="img" aria-label={label} className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart accessibilityLayer={false} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              type="number"
              dataKey="x"
              domain={[0, Math.max(1, daysBetween(range.from, range.to))]}
              ticks={ticks.map((tick) => tick.x)}
              tickFormatter={(x: number) => ticks.find((tick) => tick.x === x)?.text ?? ""}
              interval={0}
              tickLine={false}
              tickMargin={10}
              height={36}
              axisLine={{ stroke: "var(--control)" }}
              tick={text}
            />
            <YAxis
              type="number"
              dataKey="value"
              width={44}
              domain={[0, max ?? "auto"]}
              ticks={max === 10 ? [0, 2, 4, 6, 8, 10] : undefined}
              tickFormatter={tick}
              tickLine={false}
              axisLine={false}
              tick={text}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as Plotted | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-xl border border-control bg-surface px-3 py-2 text-sm">
                    <p className="font-semibold">{format(point.value)}</p>
                    <p>
                      {t(`labels.type.${point.type}`)}, {words.shortDate(point.date)}
                    </p>
                  </div>
                );
              }}
            />
            {SERIES.map(({ name, migraine }) => (
              <Scatter
                key={name}
                name={t(name)}
                data={plotted.filter((p) => (p.type === "migraine") === migraine)}
                isAnimationActive={false}
                shape={({ cx, cy }: { cx?: number; cy?: number }) => (
                  <Dot cx={cx} cy={cy} migraine={migraine} />
                )}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
