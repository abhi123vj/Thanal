"use client";

import { cn } from "cn";
import { ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { carryRange, RangeFields } from "@/features/insights/components/range-picker";
import { episodeFacts, type Fact, medicationFacts, timeFact } from "@/features/insights/domain/facts";
import {
  type DateRange, formatRange, RECENT, type Recent, recentRange, rangeError,
} from "@/features/insights/domain/ranges";
import {
  checkInStats, episodeStats, firstRecordDate, medicationStats, recordedTime,
} from "@/features/insights/domain/stats";
import { useRecords } from "@/features/records/components/records-provider";
import type { HistoryState } from "./history-state";
import { useToday } from "./use-today";

/** How often, how bad, how long, over dates chosen here. The views below keep their own dates. */
export function HistorySummary({
  state: { recent, ownRange },
  update,
  onLeave,
}: {
  state: HistoryState;
  update: (change: Partial<HistoryState>) => void;
  /** Before opening another page, so that coming back finds the same view. */
  onLeave: () => void;
}) {
  const text = useText();
  const { t } = text;
  const today = useToday();
  const id = useId();
  const range = recent ? recentRange(recent, today) : ownRange;
  const error = rangeError(range, today);
  // Their own dates start from the ones on screen.
  const choose = (next: Recent | null) =>
    update(next ? { recent: next } : { recent: null, ownRange: range });
  return (
    <section aria-labelledby={id} className="mb-6 rounded-card bg-sunk p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id={id} className="text-lg font-semibold">
          {t("history.summary.title")}
        </h2>
        {/* One line on a phone, so that the calendar is not pushed down. */}
        <select
          aria-label={t("history.summary.range")}
          className="min-h-11 max-w-full rounded-xl border border-control bg-surface px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring md:hidden"
          value={recent ?? "own"}
          onChange={(e) => choose(RECENT.find((option) => option === e.target.value) ?? null)}
        >
          {RECENT.map((option) => (
            <option key={option} value={option}>
              {t(`history.dates.last${option}`)}
            </option>
          ))}
          <option value="own">{t("history.dates.own")}</option>
        </select>
        <div
          role="group"
          aria-label={t("history.summary.range")}
          className="hidden flex-wrap gap-1.5 md:flex"
        >
          {RECENT.map((option) => (
            <Chip
              key={option}
              pressed={option === recent}
              className="min-h-11"
              onClick={() => choose(option)}
            >
              {t(`history.dates.${option}`)}
            </Chip>
          ))}
          <Chip
            pressed={recent === null}
            className="min-h-11"
            onClick={() => choose(null)}
          >
            {t("history.dates.own")}
          </Chip>
        </div>
      </div>
      {recent === null && (
        <RangeFields
          value={ownRange}
          error={error}
          today={today}
          onChange={(next) => update({ ownRange: next })}
        />
      )}
      {!error && <Figures range={range} onLeave={onLeave} />}
    </section>
  );
}

function Figures({ range, onLeave }: { range: DateRange; onLeave: () => void }) {
  const text = useText();
  const { t } = text;
  const { episodes, doses, checkIns, isComplete } = useRecords();
  const [more, setMore] = useState(false);
  const stats = episodeStats(episodes, range, checkIns);
  const medication = medicationStats(doses, range);
  const first = firstRecordDate(episodes, doses, checkIns);
  const nothing =
    stats.headacheDays === 0 &&
    medication.doses === 0 &&
    checkInStats(checkIns, episodes, range).days === 0;

  // The same words and rules as Insights and the report, so that they agree.
  const [migraineDays, , count, severity] = episodeFacts(text, stats);
  const [medicationDays] = medicationFacts(text, medication);
  const facts = [
    migraineDays,
    count,
    severity,
    timeFact(text, recordedTime(episodes, range), stats.episodes),
    medicationDays,
  ].filter((fact): fact is Fact => fact !== undefined);
  const link =
    "inline-flex min-h-11 items-center gap-0.5 rounded-lg font-medium text-primary-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring";

  return (
    <>
      <p className="mt-2 text-sm text-text-muted" aria-live="polite">
        {formatRange(text, range)}
      </p>
      {nothing ? (
        <p className="mt-2">{t(isComplete ? "history.summary.empty" : "history.noEpisodesHere")}</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-3 lg:grid-cols-5">
            {facts.map(({ name, value, basis }, i) => (
              <div
                key={name}
                // On a phone the calendar comes first, so three wait behind a button.
                className={cn("border-t border-control/40 pt-2", i > 1 && !more && "max-md:hidden")}
              >
                <dt className="text-sm">{name}</dt>
                {value !== null && (
                  <dd
                    className={cn(
                      "font-display leading-tight tabular-nums",
                      value.length > 5 ? "text-2xl" : "text-[2.25rem]",
                    )}
                  >
                    {value}
                  </dd>
                )}
                {basis && <dd className="mt-0.5 text-sm text-text-muted">{basis}</dd>}
              </div>
            ))}
          </dl>
          <div className={cn("mt-3 space-y-1 text-sm text-text-muted", !more && "max-md:hidden")}>
            <p>{t("history.summary.note")}</p>
            {first && first > range.from && (
              <p>{t("history.summary.first", { date: text.date(first) })}</p>
            )}
          </div>
          <div className="mt-1 -mb-2 flex flex-wrap items-center gap-x-6">
            <Button
              variant="ghost"
              className="-ml-4 text-primary-strong md:hidden"
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              {t(more ? "history.summary.fewer" : "history.summary.more")}
              <ChevronDown aria-hidden className={more ? "rotate-180" : undefined} />
            </Button>
            {(["insights", "report"] as const).map((page) => (
              <Link
                key={page}
                href={page === "insights" ? "/insights" : "/reports"}
                className={cn(link, !more && "max-md:hidden")}
                onNavigate={() => {
                  onLeave();
                  carryRange(range);
                }}
              >
                {t(`history.summary.${page}`)}
                <ChevronRight aria-hidden className="size-4" />
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
