import type { Text } from "@/lib/i18n";
import { locationLabel } from "../../episodes/domain/details";
import { type CustomOption, symptomLabel } from "../../options/domain/options";
import type { Change, Measure } from "./comparison";
import type { Fact } from "./facts";
import type { Pattern } from "./patterns";
import { type DateRange, formatRange, lengthOf } from "./ranges";
import type { DurationSpread } from "./spread";
import type { MonthStats } from "./stats";

/** "Last 3 months, with this month so far" */
export const describeRange = ({ t }: Text, months: number | null) =>
  months === null
    ? t("insights.period.own")
    : months === 1
      ? t("insights.period.one")
      : t("insights.period.months", { count: months });

export const rangeWithDays = (text: Text, range: DateRange) =>
  `${formatRange(text, range)} (${text.t("dates.days", { count: lengthOf(range) })})`;

export const measureLabel = ({ t }: Text, measure: Measure): string =>
  ({
    migraineDays: t("insights.migraineDays"),
    headacheDays: t("insights.headacheDays"),
    episodes: t("insights.episodes"),
    averageSeverity: t("facts.averageSeverity"),
    averageDuration: t("facts.averageDuration"),
    medicationDays: t("facts.medicationDays"),
  })[measure];

/** null stays null: it is not recorded, or too little is. */
export function measureText(text: Text, measure: Measure, value: number | null): string | null {
  if (value === null) return null;
  if (measure === "averageDuration") return text.duration(value);
  return measure === "averageSeverity" ? value.toFixed(1) : text.number(value);
}

/** "2 fewer (−20%)", "0.5 higher", "No change". null when there is nothing to compare. */
export function changeText(text: Text, { measure, difference, percent }: Change): string | null {
  const { t } = text;
  if (difference === null) return null;
  if (difference === 0) return t("insights.change.same");
  const unit =
    measure === "averageDuration" ? "time" : measure === "averageSeverity" ? "score" : "count";
  const value = measureText(text, measure, Math.abs(difference)) ?? "";
  const change = t(`insights.change.${unit}.${difference > 0 ? "more" : "less"}`, { value });
  return percent === null
    ? change
    : t("insights.change.percent", {
        change,
        percent: `${percent > 0 ? "+" : "−"}${Math.abs(percent)}`,
      });
}

/** What a month lacks: "so far", "from 21 Dec". Empty for a whole month. */
export function monthNotes({ t, shortDate }: Text, { coverage, since }: MonthStats): string[] {
  return [
    coverage !== "full" && t(`insights.coverage.${coverage}`),
    since && t("insights.coverage.since", { date: shortDate(since) }),
  ].filter((note): note is string => Boolean(note));
}

/** "Dec 2026" */
export const monthName = (text: Text, month: string) =>
  `${text.shortMonth(month)} ${month.slice(0, 4)}`;

export function patternText(text: Text, p: Pattern, custom: readonly CustomOption[]): string {
  const { t } = text;
  switch (p.kind) {
    case "months":
      return t(`insights.patterns.${p.days > p.daysBefore ? "moreDays" : "fewerDays"}`, {
        month: text.month(p.month), days: p.days,
        before: text.month(p.before), daysBefore: p.daysBefore,
      });
    case "severity":
      return t(`insights.patterns.severity.${p.band}`, { count: p.count, total: p.total });
    case "duration":
      return t("insights.patterns.duration", {
        total: p.total, duration: text.duration(p.medianMs),
      });
    case "symptom":
    case "location":
      return t(`insights.patterns.${p.kind}`, {
        name: p.kind === "symptom" ? symptomLabel(text, p.id, custom) : locationLabel(text, p.id),
        count: p.count, total: p.total,
      });
  }
}

/** "2 episodes are left out: 1 still ongoing, 1 with a date but no time." or null. */
export function leftOutText({ t }: Text, { leftOut }: DurationSpread): string | null {
  const reasons = (["ongoing", "endUnknown", "dateOnly"] as const).filter((r) => leftOut[r] > 0);
  if (reasons.length === 0) return null;
  const count = reasons.reduce((sum, r) => sum + leftOut[r], 0);
  const lead = t("insights.leftOut.lead", {
    count,
    reasons: reasons.map((r) => t(`insights.leftOut.${r}`, { count: leftOut[r] })).join(", "),
  });
  return leftOut.ongoing > 0 ? `${lead} ${t("insights.leftOut.ongoingRule")}` : lead;
}

export function durationFacts(text: Text, spread: DurationSpread): Fact[] {
  const { t } = text;
  const { medianMs, longest } = spread;
  if (!longest) return [];
  const longestFact = {
    name: t("facts.longestDuration"),
    value: text.duration(longest.ms),
    basis: t("facts.longestBasis", { date: text.date(longest.date) }),
  };
  return medianMs === null
    ? [longestFact]
    : [
        {
          name: t("facts.medianDuration"),
          value: text.duration(medianMs),
          basis: t("facts.medianBasis"),
        },
        longestFact,
      ];
}
