"use client";

import {
  CalendarDays, Gauge, HeartPulse, Leaf, ListChecks, MapPin, NotebookPen, Pill, Search, Timer,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "@/components/ui/section-heading";
import { describePeriod, type Effect } from "@/features/medications/domain/medication";
import { locationLabel } from "@/features/episodes/domain/details";
import { severityText } from "@/features/episodes/domain/describe";
import { durationOf, type Episode } from "@/features/episodes/domain/episode";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { type LocalDate, monthOf, startOfMonth } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import {
  checkInFacts, episodeFacts, type Fact, medicationFacts, scaleFact, startDayNote,
} from "../domain/facts";
import { type DateRange, formatRange } from "../domain/ranges";
import {
  checkInStats, episodeSeries, episodeStats, firstRecordDate, medicationStats, monthComparison,
  monthlyStats, type Tally,
} from "../domain/stats";
import { ChartLoading } from "./chart-loading";
import { MonthComparisonCard } from "./month-comparison";
import { MonthTable } from "./month-table";
import { PainMap } from "./pain-map";
import { RangePicker, useRange } from "./range-picker";
import { ReliefList } from "./relief-list";
import { TrendCard } from "./trend-card";
import { useToday } from "./use-today";

// The chart library is loaded only here and in trend-card, and only when shown.
const MonthChart = dynamic(() => import("./month-chart").then((m) => m.MonthChart), {
  ssr: false,
  loading: () => <ChartLoading />,
});

export function InsightsView() {
  const text = useText();
  const { t } = text;
  const { isComplete } = useRecords();
  const today = useToday();
  const state = useRange(today);
  const { range, error, months } = state;
  return (
    <Page title={t("nav.insights")} wide>
      <RangePicker state={state} today={today} />
      {!error && (
        <p className="mt-3" aria-live="polite">
          {months === null
            ? formatRange(text, range)
            : t("insights.rangeSoFar", { range: formatRange(text, range) })}
        </p>
      )}
      {!isComplete && (
        <p className="mt-1 text-sm text-text-muted">
          {t("insights.incomplete")}
        </p>
      )}
      {!error && <Figures range={range} today={today} isCustom={months === null} />}
      <Link
        href="/reports"
        className="mt-4 inline-flex min-h-11 items-center text-primary-strong underline"
      >
        {t("insights.report")}
      </Link>
    </Page>
  );
}

function Figures({
  range,
  today,
  isCustom,
}: {
  range: DateRange;
  today: LocalDate;
  isCustom: boolean;
}) {
  const text = useText();
  const { t } = text;
  const { episodes, doses, medications, checkIns, customOptions } = useRecords();
  const stats = episodeStats(episodes, range, checkIns);
  const medication = medicationStats(doses, range);
  const checkIn = checkInStats(checkIns, episodes, range);
  const firstRecord = firstRecordDate(episodes, doses, checkIns);
  // Own dates can reach back years before the first record.
  const byMonth = monthlyStats(episodes, range, today, firstRecord, checkIns).filter(
    (m) => !isCustom || m.coverage !== "none",
  );
  const nothing = stats.headacheDays === 0 && medication.doses === 0 && checkIn.days === 0;
  /** MED-8, when the doses are all of one medication in the list. */
  const periodOf = (ids: readonly string[]) => {
    const found = ids.length === 1 && medications.find((m) => m.id === ids[0]);
    return found ? describePeriod(text, found) : null;
  };

  return (
    <>
      {nothing ? (
        <Card className="mt-4">
          {firstRecord ? (
            <p>{t("insights.nothingInRange")}</p>
          ) : (
            <>
              <p>{t("insights.nothingYet")}</p>
              <Link
                href="/home"
                className="mt-1 inline-flex min-h-11 items-center text-primary-strong underline"
              >
                {t("nav.goHome")}
              </Link>
            </>
          )}
        </Card>
      ) : (
        <div className="mt-4 grid gap-6">
          <section aria-labelledby="episodes">
            <SectionHeading id="episodes" title={t("insights.episodes")} icon={HeartPulse} />
            <FactCards facts={episodeFacts(text, stats)} />
            <p className="mt-2 text-sm text-text-muted">{startDayNote(text, stats.startDayOnly)}</p>
          </section>

          <Card aria-labelledby="by-month">
            <SectionHeading id="by-month" title={t("insights.byMonth")} icon={CalendarDays} />
            {firstRecord && startOfMonth(monthOf(firstRecord)) > range.from && (
              <p className="mb-2 text-sm text-text-muted">
                {t("insights.firstRecord", { date: text.date(firstRecord) })}
              </p>
            )}
            <div className="grid gap-6 md:grid-cols-2">
              <MonthChart months={byMonth} />
              <MonthTable months={byMonth} />
            </div>
          </Card>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <TrendCard
              title={t("insights.pain.title")}
              icon={Gauge}
              basis={t("insights.pain.basis")}
              empty={t("insights.pain.empty")}
              missing={(count) => t("insights.pain.missing", { count })}
              series={episodeSeries(episodes, range, (e) => e.painPeak)}
              range={range}
              max={10}
              tick={String}
              format={(n) => severityText(text, n)}
            />
            <TrendCard
              title={t("insights.duration.title")}
              icon={Timer}
              basis={t("insights.duration.basis")}
              empty={t("insights.duration.empty")}
              missing={(count) => t("insights.duration.missing", { count })}
              series={episodeSeries(episodes, range, hoursOf)}
              range={range}
              tick={(hours) => t("dates.hoursShort", { count: hours })}
              format={(hours) => text.duration(hours * HOUR_MS)}
            />
          </div>

          {!isCustom && (
            <MonthComparisonCard
              comparison={monthComparison(episodes, today, firstRecord, checkIns)}
              firstRecord={firstRecord}
            />
          )}

          {stats.locations.answered > 0 && (
            <Card aria-labelledby="locations">
              <SectionHeading id="locations" title={t("insights.whereItHurt")} icon={MapPin} />
              <p className="mb-3 text-sm text-text-muted">
                {t("insights.whereNote", {
                  count: stats.locations.answered,
                  total: stats.episodes,
                })}
              </p>
              <div className="grid items-start gap-6 md:grid-cols-2">
                <PainMap tally={stats.locations} />
                <TallyBars tally={stats.locations} label={(id) => locationLabel(text, id)} />
              </div>
            </Card>
          )}

          <Card aria-labelledby="symptoms">
            <SectionHeading id="symptoms" title={t("episode.symptoms")} icon={ListChecks} />
            {stats.symptoms.answered === 0 ? (
              <p className="mt-1 text-text-muted">{t("insights.noSymptoms")}</p>
            ) : (
              <>
                <p className="text-sm text-text-muted">
                  {t("insights.symptomsNote", {
                    count: stats.symptoms.answered,
                    total: stats.episodes,
                  })}
                </p>
                <TallyBars tally={stats.symptoms} label={(id) => symptomLabel(text, id, customOptions)} />
              </>
            )}
          </Card>

          {stats.triggers.answered > 0 && (
            <Card aria-labelledby="triggers">
              <SectionHeading id="triggers" title={t("episode.triggers")} icon={Search} />
              <p className="text-sm text-text-muted">
                {t("insights.triggersNote")}
              </p>
              <TallyList
                tally={stats.triggers}
                label={(id) => optionLabel(text, "trigger", id, customOptions)}
              />
            </Card>
          )}

          <section aria-labelledby="medication">
            <SectionHeading id="medication" title={t("episode.medication")} icon={Pill} />
            {medication.doses === 0 ? (
              <p className="text-text-muted">{t("insights.noMedication")}</p>
            ) : (
              <>
                <FactCards facts={medicationFacts(text, medication)} />
                <Card className="mt-2">
                  <ul className="grid gap-3">
                    {medication.medications.map((m) => (
                      <li key={m.name}>
                        <span className="block font-medium break-words">{m.name}</span>
                        <span className="block">
                          {t("units.dosesOnDays", { doses: m.doses, days: m.days })}
                        </span>
                        {periodOf(m.medicationIds) && (
                          <span className="block text-sm text-text-muted">
                            {periodOf(m.medicationIds)}
                          </span>
                        )}
                        <span className="block text-sm">
                          {t("insights.helpedCounts", { counts: effectsText(text, m.effects) })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
                <p className="mt-2 text-sm text-text-muted">
                  {t("insights.medicationNote")}
                </p>
              </>
            )}
          </section>

          {stats.relief.answered > 0 && (
            <Card aria-labelledby="relief">
              <SectionHeading id="relief" title={t("episode.relief")} icon={Leaf} />
              <p className="text-sm text-text-muted">
                {t("insights.reliefNote", { count: stats.relief.answered })}
              </p>
              <ReliefList relief={stats.relief} customOptions={customOptions} />
            </Card>
          )}

          {checkIn.days > 0 && (
            <section aria-labelledby="check-ins">
              <SectionHeading id="check-ins" title={t("insights.checkIns")} icon={NotebookPen} />
              <FactCards
                facts={[
                  ...checkInFacts(text, checkIn),
                  ...checkIn.custom.map(({ id, summary }) =>
                    scaleFact(text, optionLabel(text, "check_in_factor", id, customOptions), summary),
                  ),
                ]}
              />
            </section>
          )}
        </div>
      )}
    </>
  );
}

const HOUR_MS = 3_600_000;
/** In hours, so that the scale has round numbers. */
const hoursOf = (e: Episode) => {
  const ms = durationOf(e);
  return ms === null ? null : ms / HOUR_MS;
};

const EFFECT_ORDER: Effect[] = ["good", "some", "none"];

/** MED-9: counts of the user's own answers, with the doses that have none. */
export const effectsText = ({ t }: Text, effects: Record<Effect | "notRecorded", number>) =>
  [
    ...EFFECT_ORDER.map((e) =>
      t("insights.answerCount", { answer: t(`labels.effect.${e}`), count: effects[e] }),
    ),
    t("insights.noAnswer", { count: effects.notRecorded }),
  ].join(", ");

/** The count says it all; the bar only makes it quicker to see. */
function TallyBars({ tally, label }: { tally: Tally; label: (id: string) => string }) {
  const { t } = useText();
  return (
    <ul className="mt-2 grid gap-2">
      {tally.items.map((item) => (
        <li key={item.id}>
          <span className="flex justify-between gap-4">
            <span className="min-w-0 break-words">{label(item.id)}</span>
            <span className="shrink-0 tabular-nums">
              {t("common.outOf", { count: item.count, total: tally.answered })}
            </span>
          </span>
          <Progress aria-hidden className="mt-1" value={(item.count / tally.answered) * 100} />
        </li>
      ))}
    </ul>
  );
}

function TallyList({ tally, label }: { tally: Tally; label: (id: string) => string }) {
  const { t } = useText();
  return (
    <>
      <p className="mt-1 text-sm text-text-muted">
        {t("insights.withAny", { count: tally.answered })}
      </p>
      <TallyBars tally={tally} label={label} />
    </>
  );
}

function FactCards({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {facts.map(({ name, value, basis }) => (
        <div key={name} className="rounded-card border border-border bg-surface shadow-soft p-3">
          <dt className="text-sm">{name}</dt>
          {value !== null && <dd className="text-2xl font-semibold">{value}</dd>}
          {basis && <dd className="text-sm text-text-muted">{basis}</dd>}
        </div>
      ))}
    </dl>
  );
}
