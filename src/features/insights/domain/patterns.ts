import type { LocalMonth } from "@/lib/dates";
import { addMonths } from "@/lib/dates";
import type { Breakdown } from "./breakdown";
import { type DurationSpread, type SeveritySpread, totalOf } from "./spread";
import type { MonthStats, Tally } from "./stats";

/** Fewer answers than this are not called a pattern. */
export const MIN_FOR_PATTERN = 5;
/** Months closer than this are not called different. */
const MIN_DAYS_APART = 2;

/** What the records show, and what it was counted from. Never why. */
export type Pattern =
  | { kind: "months"; month: LocalMonth; days: number; before: LocalMonth; daysBefore: number }
  | { kind: "severity"; band: "mild" | "moderate" | "severe"; count: number; total: number }
  | { kind: "duration"; medianMs: number; total: number }
  | { kind: "symptom" | "location"; id: string; count: number; total: number };

/** The two latest whole months that both have records, one after the other. */
function monthPattern(months: readonly MonthStats[]): Pattern[] {
  const whole = months.filter((m) => m.coverage === "full" && !m.since);
  for (let i = whole.length - 1; i > 0; i--) {
    const [before, now] = [whole[i - 1], whole[i]];
    if (!before || !now || addMonths(before.month, 1) !== now.month) continue;
    if (before.migraineDays === null || now.migraineDays === null) continue;
    if (Math.abs(now.migraineDays - before.migraineDays) < MIN_DAYS_APART) return [];
    return [{
      kind: "months", month: now.month, days: now.migraineDays,
      before: before.month, daysBefore: before.migraineDays,
    }];
  }
  return [];
}

/** Only when one band holds more than half. */
function severityPattern({ scores, count }: SeveritySpread): Pattern[] {
  if (count < MIN_FOR_PATTERN) return [];
  const bands = [
    { band: "mild", from: 1, to: 3 },
    { band: "moderate", from: 4, to: 6 },
    { band: "severe", from: 7, to: 10 },
  ] as const;
  return bands.flatMap(({ band, from, to }) => {
    const inBand = scores
      .filter(({ score }) => from <= score && score <= to)
      .reduce((sum, score) => sum + totalOf(score), 0);
    return inBand > count / 2
      ? [{ kind: "severity" as const, band, count: inBand, total: count }]
      : [];
  });
}

/** Only one that leads alone, and more than once or twice. */
function topPattern(kind: "symptom" | "location", { answered, items }: Tally): Pattern[] {
  const [first, second] = items;
  if (answered < MIN_FOR_PATTERN || !first || first.count < 3) return [];
  if (second?.count === first.count) return [];
  return [{ kind, id: first.id, count: first.count, total: answered }];
}

export const patternsIn = (found: {
  months: readonly MonthStats[];
  severity: SeveritySpread;
  duration: DurationSpread;
  symptoms: Breakdown;
  locations: Breakdown;
}): Pattern[] => [
  ...monthPattern(found.months),
  ...severityPattern(found.severity),
  ...(found.duration.medianMs !== null && found.duration.count >= MIN_FOR_PATTERN
    ? [{ kind: "duration" as const, medianMs: found.duration.medianMs, total: found.duration.count }]
    : []),
  ...topPattern("symptom", found.symptoms.all),
  ...topPattern("location", found.locations.all),
];
