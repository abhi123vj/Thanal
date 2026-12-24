import type { Text } from "@/lib/i18n";
import {
  type CheckInStats, type EpisodeStats, type MedicationStats, MIN_FOR_AVERAGE,
  type RecordedTime, type ScaleSummary,
} from "./stats";

/** One statistic in words. Insights and reports both use these, so they agree. */
export type Fact = {
  name: string;
  /** null when it is hidden. Then `basis` says what is missing. */
  value: string | null;
  basis: string | null;
};

export function episodeFacts(text: Text, stats: EpisodeStats): Fact[] {
  const { t } = text;
  const { episodes, severity, duration, startedBefore, checkInOnlyDays } = stats;
  const min = MIN_FOR_AVERAGE;
  const outOfTen = (count: number) => t("facts.outOfTen", { count, total: episodes });
  return [
    { name: t("insights.migraineDays"), value: String(stats.migraineDays), basis: null },
    {
      name: t("insights.headacheDays"),
      value: String(stats.headacheDays),
      basis: checkInOnlyDays > 0 ? t("facts.fromCheckIns", { count: checkInOnlyDays }) : null,
    },
    {
      name: t("insights.episodes"),
      value: String(episodes),
      basis: startedBefore > 0 ? t("facts.startedBefore", { count: startedBefore }) : null,
    },
    severity.average === null
      ? {
          name: t("facts.averageSeverity"),
          value: null,
          basis: t("facts.needsSeverity", { min, count: severity.count }),
        }
      : {
          name: t("facts.averageSeverity"),
          value: severity.average.toFixed(1),
          basis: outOfTen(severity.count),
        },
    severity.max === null
      ? { name: t("facts.highestSeverity"), value: null, basis: t("facts.noSeverity") }
      : {
          name: t("facts.highestSeverity"),
          value: String(severity.max),
          basis: outOfTen(severity.count),
        },
    duration.averageMs === null
      ? {
          name: t("facts.averageDuration"),
          value: null,
          basis: t("facts.needsTimes", { min, count: duration.count }),
        }
      : {
          name: t("facts.averageDuration"),
          value: text.duration(duration.averageMs),
          basis: t("facts.from", { count: duration.count, total: episodes }),
        },
  ];
}

/** Hidden without a single known length, because "0 min" would be untrue. */
export function timeFact(text: Text, time: RecordedTime, episodes: number): Fact {
  const { t } = text;
  const name = t("facts.recordedTime");
  return time.count === 0
    ? { name, value: null, basis: t("facts.noTimes") }
    : {
        name,
        value: text.about(text.duration(time.ms), time.approximate),
        basis: t("facts.from", { count: time.count, total: episodes }),
      };
}

export const medicationFacts = ({ t }: Text, stats: MedicationStats): Fact[] => [
  { name: t("facts.medicationDays"), value: String(stats.days), basis: null },
  { name: t("facts.doses"), value: String(stats.doses), basis: null },
];

/** How open episodes are counted (D-06), and how many that affects. */
export function startDayNote({ t }: Text, affected: number): string {
  const rule = t("facts.startDayRule");
  return affected === 0 ? rule : `${rule} ${t("facts.startDayApplies", { count: affected })}`;
}

/** "3.4 out of 5, from 6 check-ins", or what is still missing. */
export function scaleFact({ t }: Text, name: string, { count, average }: ScaleSummary): Fact {
  return average === null
    ? { name, value: null, basis: t("facts.needsCheckIns", { min: MIN_FOR_AVERAGE, count }) }
    : { name, value: average.toFixed(1), basis: t("facts.outOfFive", { count }) };
}

export const SCALE_FIELDS = ["wellbeing", "sleepQuality", "stress", "hydration"] as const;

export function checkInFacts(text: Text, stats: CheckInStats): Fact[] {
  const { t } = text;
  return [
    { name: t("facts.daysCheckedIn"), value: String(stats.days), basis: null },
    {
      name: t("facts.clearDays"),
      value: String(stats.clearDays),
      basis: t("facts.clearDaysBasis"),
    },
    {
      name: t("facts.noMigraineDays"),
      value: String(stats.noMigraineDays),
      basis: t("facts.noMigraineDaysBasis"),
    },
    ...SCALE_FIELDS.filter((field) => stats.scales[field].count > 0).map((field) =>
      scaleFact(text, t(`facts.scale.${field}`), stats.scales[field]),
    ),
  ];
}
