"use client";

import { cn } from "cn";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildMonth, severityLevel } from "@/features/history/domain/calendar";
import { Bars, CalendarKey, Mark } from "@/features/history/components/month-grid";
import { severityBand } from "@/features/episodes/domain/episode";
import { PainMap } from "@/features/insights/components/pain-map";
import { addDays } from "@/lib/dates";
import {
  EXAMPLE_BY_MONTH, EXAMPLE_EPISODES, EXAMPLE_MONTH, EXAMPLE_NOVEMBER, EXAMPLE_PLACES,
  EXAMPLE_REPORT, EXAMPLE_TODAY,
} from "./example-records";

const VIEWS = ["calendar", "insights", "history", "report"] as const;
type View = (typeof VIEWS)[number];

/**
 * The app's ways of looking back, filled with one invented person's November.
 * Built from the app's own pieces (calendar marks, the head map) and its own
 * calendar logic, so what is shown is what the app shows.
 */
export function LookBack() {
  const { t } = useText();
  const [view, setView] = useState<View>("calendar");
  const names: Record<View, string> = {
    calendar: t("history.calendar"),
    insights: t("nav.insights"),
    history: t("nav.history"),
    report: t("reports.title"),
  };
  return (
    <section aria-label={t("landing.look.label")} className="w-full">
      <Tabs value={view} onValueChange={(next) => setView(next as View)}>
        <TabsList className="flex-wrap border-0 bg-sunk">
          {VIEWS.map((name) => (
            <TabsTrigger key={name} value={name} className="px-3">
              {names[name]}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="mt-4 rounded-[1.75rem] border border-border bg-surface p-4 shadow-soft sm:p-6">
          <TabsContent value="calendar">
            <ExampleCalendar />
          </TabsContent>
          <TabsContent value="insights">
            <ExampleInsights />
          </TabsContent>
          <TabsContent value="history">
            <ExampleHistory />
          </TabsContent>
          <TabsContent value="report">
            <ExampleReport />
          </TabsContent>
          <p className="mt-5 border-t border-border pt-3 text-sm text-text-muted">
            {t("landing.example")} · {t(`landing.look.${view}Note`)}
          </p>
        </div>
      </Tabs>
    </section>
  );
}

const WEEKDAYS = Array.from({ length: 7 }, (_, i) => addDays("2024-01-01", i));

function ExampleCalendar() {
  const text = useText();
  const weeks = buildMonth(text, EXAMPLE_MONTH, EXAMPLE_EPISODES, [], EXAMPLE_TODAY);
  return (
    <>
      <h3 id="example-month" className="mb-2 px-1 font-semibold">
        {text.month(EXAMPLE_MONTH)}
      </h3>
      <table aria-labelledby="example-month" className="w-full table-fixed">
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col" className="py-1 text-sm font-normal text-text-muted">
                <span aria-hidden>{text.shortWeekday(day)}</span>
                <span className="sr-only">{text.weekdayName(day)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, i) => (
            <tr key={i}>
              {week.map((day, j) => (
                <td key={j} className="p-1">
                  {day && (
                    <div
                      className={cn(
                        "flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl",
                        day.mark === "migraine" && "bg-migraine-soft",
                      )}
                    >
                      <span className="sr-only">{day.label}</span>
                      <span aria-hidden className="leading-6">{Number(day.date.slice(8))}</span>
                      <span aria-hidden className="flex h-4 items-center">
                        {day.kind && <Mark type={day.kind} />}
                      </span>
                      <Bars level={day.severity === null ? 0 : severityLevel(day.severity)} />
                    </div>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="-mx-3 mt-2">
        <CalendarKey tinted={false} />
      </div>
    </>
  );
}

function ExampleInsights() {
  const text = useText();
  const { t } = text;
  const most = Math.max(...EXAMPLE_BY_MONTH.map((m) => m.days));
  const n = EXAMPLE_NOVEMBER;
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.1fr] md:gap-8">
      <div>
        <h3 className="font-semibold">{text.month(EXAMPLE_MONTH)}</h3>
        <dl className="mt-2 divide-y divide-border">
          <Fact name={t("insights.migraineDays")} value={text.number(n.migraineDays)} />
          <Fact
            name={t("facts.averageSeverity")}
            value={text.number(n.averageSeverity)}
            basis={t("facts.outOfTen", { count: n.withSeverity, total: n.episodes })}
          />
          <Fact name={t("facts.highestSeverity")} value={text.number(n.highest)} />
        </dl>
        <h3 className="mt-5 font-semibold">{t("landing.look.byMonth")}</h3>
        {/* Plain bars, as on Home. The figures are written beside them. */}
        <ul className="mt-3 space-y-2">
          {EXAMPLE_BY_MONTH.map(({ month, days }) => (
            <li key={month} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-3 text-sm">
              <span>{text.shortMonth(month)}</span>
              <span className="h-3 rounded-full bg-sunk">
                <span
                  className="block h-full rounded-full bg-migraine"
                  style={{ width: `${(days / most) * 100}%` }}
                />
              </span>
              <span className="text-right font-medium">{text.number(days)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="font-semibold">{t("insights.whereItHurt")}</h3>
        <p className="mb-3 text-sm text-text-muted">
          {t("insights.whereNote", { count: EXAMPLE_PLACES.answered, total: n.episodes })}
        </p>
        <PainMap tally={EXAMPLE_PLACES} />
      </div>
    </div>
  );
}

function Fact({ name, value, basis }: { name: string; value: string; basis?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt>{name}</dt>
      <dd className="text-right">
        <span className="text-lg font-semibold">{value}</span>
        {basis && <span className="block text-sm text-text-muted">{basis}</span>}
      </dd>
    </div>
  );
}

function ExampleHistory() {
  const text = useText();
  const { t } = text;
  const latest = EXAMPLE_EPISODES.toReversed().slice(0, 4);
  return (
    <ul className="space-y-2">
      {latest.map((e) => (
        <li
          key={e.startDate}
          className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3.5"
        >
          <span
            aria-hidden
            className={cn(
              "size-3 shrink-0 rounded-full border-2",
              e.type === "migraine" ? "border-migraine bg-migraine" : "border-headache",
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t(`labels.type.${e.type}`)}</span>
            <span className="block">
              {text.date(e.startDate)}, {e.time}
            </span>
            <span className="block text-sm text-text-muted">
              {[
                e.painPeak === null
                  ? t("labels.severityFilter.not_recorded")
                  : t("labels.severity.named", {
                      value: e.painPeak,
                      word: t(`labels.severity.${severityBand(e.painPeak)}`),
                    }),
                text.duration(e.hours * 3_600_000),
              ].join(" · ")}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function ExampleReport() {
  const text = useText();
  const { t } = text;
  const r = EXAMPLE_REPORT;
  return (
    <div className="mx-auto max-w-[30rem] rounded-sm border border-border bg-background px-5 py-6 shadow-soft sm:px-8">
      <h3 className="font-display text-xl">{t("reports.heading")}</h3>
      <p className="text-sm text-text-muted">
        {t("dates.range", { from: text.dayMonth(r.from), to: text.date(r.to) })}
      </p>
      <dl className="mt-4 divide-y divide-border border-t border-border">
        <Fact name={t("insights.migraineDays")} value={text.number(r.migraineDays)} />
        <Fact
          name={t("facts.averageSeverity")}
          value={text.number(r.averageSeverity)}
          basis={t("facts.from", { count: r.withSeverity, total: r.episodes })}
        />
        <Fact
          name={t("landing.mostSymptom")}
          value={t("options.symptom.nausea")}
          basis={t("common.outOf", { count: r.symptomCount, total: r.episodes })}
        />
      </dl>
      <p className="mt-4 text-sm text-text-muted">{t("reports.discuss")}</p>
    </div>
  );
}
