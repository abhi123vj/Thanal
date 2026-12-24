"use client";

import { CalendarDays } from "lucide-react";
import { useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { EpisodeRow } from "@/features/episodes/components/episode-row";
import { touchesRange } from "@/features/episodes/domain/days";
import { endOfMonth, type LocalDate, type LocalMonth, monthOf, startOfMonth } from "@/lib/dates";
import type { Source } from "../domain/comparison";
import { type Insights, monthBefore } from "../domain/insights";
import type { MonthStats } from "../domain/stats";
import { changeText, monthName, monthNotes } from "../domain/words";
import { MonthTable, otherDays } from "./month-table";
import { ShowTable } from "./show-table";
import { SplitBar, SplitKey } from "./split-bar";

/** A bar is never full for a day or two, which would look like a bad month. */
const SHORTEST_SCALE = 10;
const SHOWN = 5;

/** Months before the first record become one line, so that they do not fill the screen. */
function rowsOf(months: readonly MonthStats[]) {
  const blank = months.filter((m) => m.coverage === "none");
  return { blank, rows: months.filter((m) => m.coverage !== "none") };
}

export function MonthSection({
  insights: { months, range, firstRecord },
  source,
  today,
}: {
  insights: Insights;
  source: Source;
  today: LocalDate;
}) {
  const text = useText();
  const { t } = text;
  const [chosen, setChosen] = useState<LocalMonth | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { blank, rows } = rowsOf(months);
  const counted = rows.filter((m) => m.headacheDays !== null);
  // The latest month with records, until one is chosen that is still in the range.
  const selected = counted.find((m) => m.month === chosen) ?? counted.at(-1);
  const max = Math.max(SHORTEST_SCALE, ...rows.map((m) => m.headacheDays ?? 0));
  const [first, last] = [blank[0], blank.at(-1)];
  return (
    <Card aria-labelledby="by-month">
      <SectionHeading id="by-month" title={t("insights.byMonth")} icon={CalendarDays} />
      <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
        <div>
          <SplitKey unit="days" />
          <ul aria-label={t("insights.months.chart")} className="grid gap-1">
            {first && last && (
              <li className="px-3 py-2 text-sm text-text-muted">
                {first === last
                  ? monthName(text, first.month)
                  : t("dates.range", {
                      from: monthName(text, first.month), to: monthName(text, last.month),
                    })}
                {": "}
                {t("insights.noData")}
              </li>
            )}
            {rows.map((m) => (
              <MonthRow
                key={m.month}
                month={m}
                max={max}
                pressed={m === selected}
                onChoose={() => {
                  setChosen(m.month);
                  // On a phone the episodes are below a long list of months.
                  requestAnimationFrame(() =>
                    panel.current?.scrollIntoView({ block: "nearest" }),
                  );
                }}
              />
            ))}
          </ul>
          <p className="mt-3 text-sm text-text-muted">
            {firstRecord && startOfMonth(monthOf(firstRecord)) > range.from
              ? t("insights.firstRecord", { date: text.date(firstRecord) })
              : rows.some((m) => m.coverage === "empty") && t("insights.months.blank")}
          </p>
          <ShowTable>
            <MonthTable months={months} />
          </ShowTable>
        </div>
        {selected && (
          <div ref={panel} className="scroll-mt-4 scroll-mb-24">
            <MonthPanel
              key={selected.month}
              month={selected}
              range={range}
              source={source}
              before={monthBefore(source, selected, today, firstRecord)}
            />
          </div>
        )}
      </div>
    </Card>
  );
}

function MonthRow({
  month,
  max,
  pressed,
  onChoose,
}: {
  month: MonthStats;
  max: number;
  pressed: boolean;
  onChoose: () => void;
}) {
  const text = useText();
  const { t } = text;
  const notes = month.coverage === "empty" ? [] : monthNotes(text, month);
  const name = (
    <span className="min-w-0">
      <span className="font-medium">{monthName(text, month.month)}</span>
      {notes.length > 0 && <span className="text-text-muted"> {notes.join(", ")}</span>}
    </span>
  );
  if (month.headacheDays === null) {
    return (
      <li className="flex flex-wrap justify-between gap-x-4 px-3 py-2 text-sm">
        {name}
        <span className="text-text-muted">{t("insights.nothingRecorded")}</span>
      </li>
    );
  }
  const { headacheDays, migraineDays, episodes } = month;
  return (
    <li>
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onChoose}
        className={`block min-h-14 w-full rounded-xl border px-3 py-2 text-left text-sm outline-none transition-colors duration-150 hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring ${pressed ? "border-primary-strong bg-primary-soft" : "border-transparent"}`}
      >
        <span className="mb-1.5 flex flex-wrap justify-between gap-x-4">
          {name}{" "}
          <span className="tabular-nums">
            <span className="font-semibold">{t("dates.days", { count: headacheDays })}</span>
            {" · "}
            {t("units.episodes", { count: episodes })}
          </span>
        </span>
        <SplitBar split={{ migraine: migraineDays, other: headacheDays - migraineDays }} max={max} />
      </button>
    </li>
  );
}

/** One month: its figures, the month before it, and the episodes behind them. */
function MonthPanel({
  month,
  range,
  source,
  before,
}: {
  month: MonthStats;
  range: Insights["range"];
  source: Source;
  before: ReturnType<typeof monthBefore>;
}) {
  const text = useText();
  const { t } = text;
  const [all, setAll] = useState(false);
  const first = startOfMonth(month.month);
  const last = endOfMonth(month.month);
  const from = first > range.from ? first : range.from;
  const to = last < range.to ? last : range.to;
  const episodes = source.episodes.filter((e) => touchesRange(e, from, to));
  const figures = [
    { key: "migraineDays", name: t("insights.migraineDays"), value: month.migraineDays },
    { key: "other", name: t("insights.otherHeadacheDays"), value: otherDays(month) },
    { key: "episodes", name: t("insights.episodes"), value: month.episodes },
  ];
  const changes = before && [
    { name: t("insights.migraineDays"), measure: "migraineDays" as const },
    { name: t("insights.headacheDays"), measure: "headacheDays" as const },
    { name: t("insights.episodes"), measure: "episodes" as const },
  ].map(({ name, measure }) =>
    t("common.labelled", {
      label: name,
      value:
        changeText(text, {
          measure, now: month[measure], then: before[measure], percent: null,
          difference: (month[measure] ?? 0) - before[measure],
        }) ?? "",
    }),
  );
  return (
    <section aria-labelledby="month-panel">
      <h3 id="month-panel" className="text-lg font-semibold">
        {text.month(month.month)}
      </h3>
      <dl className="mt-2 grid grid-cols-3 gap-3 border-y border-border py-3">
        {figures.map(({ key, name, value }) => (
          <div key={key} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="text-sm break-words text-text-muted">{name}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 text-sm text-text-muted">
        {before && changes ? (
          <>
            <p>{t("insights.months.compared", { month: text.month(before.month) })}</p>
            <ul className="text-text">
              {changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            {month.coverage === "soFar"
              ? t("insights.months.notOver")
              : t("insights.months.notWhole")}
          </p>
        )}
      </div>
      {episodes.length === 0 ? (
        <p className="mt-3">{t("insights.months.zero")}</p>
      ) : (
        <>
          <ul className="-mx-3 mt-2 divide-y divide-border">
            {(all ? episodes : episodes.slice(0, SHOWN)).map((e) => (
              <li key={e.id}>
                <EpisodeRow episode={e} plain />
              </li>
            ))}
          </ul>
          {episodes.some((e) => e.startDate < from) && (
            <p className="mt-1 text-sm text-text-muted">{t("insights.months.touching")}</p>
          )}
          {!all && episodes.length > SHOWN && (
            <Button variant="outline" className="mt-2" onClick={() => setAll(true)}>
              {t("insights.months.showAll", { count: episodes.length })}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
