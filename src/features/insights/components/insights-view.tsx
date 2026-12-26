"use client";

import {
  BellRing, FileText, Leaf, NotebookPen, Rows3, Scale, Search, Sprout,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { optionLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import type { LocalDate } from "@/lib/dates";
import { checkInFacts, scaleFact } from "../domain/facts";
import { insightsFor } from "../domain/insights";
import { type DateRange, formatRange } from "../domain/ranges";
import { describeRange, patternText, rangeWithDays } from "../domain/words";
import { ComparisonTable } from "./comparison-table";
import { DurationCard } from "./duration-card";
import { FactList } from "./fact-list";
import { MedicationCard } from "./medication-card";
import { MonthSection } from "./month-section";
import { Overview } from "./overview";
import { RangePicker, useRange } from "./range-picker";
import { RecordedList } from "./recorded-list";
import { ReliefList } from "./relief-list";
import { SeverityCard } from "./severity-card";
import { SymptomsCard } from "./symptoms-card";
import { TallyBars } from "./tally-bars";
import { useToday } from "./use-today";
import { hasWarningAnswers, WarningList } from "./warning-list";
import { WhereCard } from "./where-card";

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
          <span className="block font-medium">{describeRange(text, months)}</span>
          <span className="block text-text-muted">{rangeWithDays(text, range)}</span>
        </p>
      )}
      {!isComplete && (
        <p className="mt-1 text-sm text-text-muted">
          {t("insights.incomplete")}
        </p>
      )}
      {!error && <Figures range={range} today={today} months={months} />}
    </Page>
  );
}

function Figures({
  range: { from, to },
  today,
  months,
}: {
  range: DateRange;
  today: LocalDate;
  /** null for own dates. */
  months: number | null;
}) {
  const text = useText();
  const { t } = text;
  const { episodes, doses, medications, checkIns, customOptions } = useRecords();
  const source = useMemo(() => ({ episodes, doses, checkIns }), [episodes, doses, checkIns]);
  // One calculation for the whole page, so that every section changes together.
  const insights = useMemo(
    () => insightsFor(source, { from, to }, months, today),
    [source, from, to, months, today],
  );
  const { stats, medication, checkIn, firstRecord, comparison, patterns, range } = insights;

  if (stats.headacheDays === 0 && medication.doses === 0 && checkIn.days === 0) {
    return (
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
    );
  }
  const pair = "grid grid-cols-1 items-start gap-6 lg:grid-cols-2";
  return (
    <div className="mt-5 grid grid-cols-1 gap-6">
      <Overview insights={insights} />

      <div className={`${pair} px-1 lg:gap-12 lg:px-6`}>
        <section aria-labelledby="patterns">
          <SectionHeading id="patterns" title={t("insights.patterns.title")} icon={Sprout} />
          {patterns.length === 0 ? (
            <p>{t("insights.patterns.none")}</p>
          ) : (
            <>
              <p className="text-sm text-text-muted">
                {t("insights.patterns.from", { range: formatRange(text, range) })}
              </p>
              <ul className="mt-2 divide-y divide-border">
                {patterns.map((p) => (
                  <li key={p.kind} className="py-2.5">
                    {patternText(text, p, customOptions)}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-text-muted">{t("insights.patterns.note")}</p>
            </>
          )}
        </section>
        <section aria-labelledby="recorded">
          <SectionHeading id="recorded" title={t("insights.recorded.title")} icon={Rows3} />
          <p className="mb-3 text-sm text-text-muted">{t("insights.recorded.note")}</p>
          <RecordedList insights={insights} />
        </section>
      </div>

      <MonthSection insights={insights} source={source} today={today} />

      <div className={pair}>
        <SeverityCard insights={insights} episodes={episodes} />
        <DurationCard insights={insights} episodes={episodes} />
      </div>

      <Card aria-labelledby="comparison">
        <SectionHeading id="comparison" title={t("insights.comparison.title")} icon={Scale} />
        <ComparisonTable comparison={comparison} months={months} firstRecord={firstRecord} />
      </Card>

      <WhereCard insights={insights} />

      <div className={pair}>
        <div className="grid grid-cols-1 gap-6">
          <SymptomsCard insights={insights} customOptions={customOptions} />
          {hasWarningAnswers(stats.warnings) && (
            <Card aria-labelledby="warnings">
              <SectionHeading id="warnings" title={t("episode.warning")} icon={BellRing} />
              <WarningList warnings={stats.warnings} />
            </Card>
          )}
          {stats.triggers.answered > 0 && (
            <Card aria-labelledby="triggers">
              <SectionHeading id="triggers" title={t("episode.triggers")} icon={Search} />
              <p className="text-sm text-text-muted">
                {t("insights.triggersNote")}
              </p>
              <p className="mt-1 text-sm text-text-muted">
                {t("insights.withAny", { count: stats.triggers.answered })}
              </p>
              <TallyBars
                tally={stats.triggers}
                label={(id) => optionLabel(text, "trigger", id, customOptions)}
              />
            </Card>
          )}
        </div>
        <div className="grid grid-cols-1 gap-6">
          <MedicationCard insights={insights} doses={doses} medications={medications} />
          {stats.relief.answered > 0 && (
            <Card aria-labelledby="relief">
              <SectionHeading id="relief" title={t("episode.relief")} icon={Leaf} />
              <p className="text-sm text-text-muted">
                {t("insights.reliefNote", { count: stats.relief.answered })}
              </p>
              <ReliefList relief={stats.relief} customOptions={customOptions} />
            </Card>
          )}
        </div>
      </div>

      {checkIn.days > 0 && (
        <Card aria-labelledby="check-ins">
          <SectionHeading id="check-ins" title={t("insights.checkIns")} icon={NotebookPen} />
          <FactList
            facts={[
              ...checkInFacts(text, checkIn),
              ...checkIn.custom.map(({ id, summary }) =>
                scaleFact(text, optionLabel(text, "check_in_factor", id, customOptions), summary),
              ),
            ]}
          />
        </Card>
      )}

      <section aria-labelledby="doctor" className="rounded-card bg-sunk p-4 sm:p-6">
        <SectionHeading id="doctor" title={t("insights.doctor.title")} icon={FileText} />
        <div className="grid items-center gap-4 md:grid-cols-[1fr_auto]">
          <p>{t("insights.doctor.note")}</p>
          <Button asChild size="lg">
            <Link href="/reports">{t("insights.report")}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
