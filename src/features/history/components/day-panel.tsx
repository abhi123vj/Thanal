"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckInSheet } from "@/features/check-ins/components/check-in-sheet";
import { checkInOn, isAnswered } from "@/features/check-ins/domain/check-in";
import { describeCheckIn } from "@/features/check-ins/domain/describe";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { setNewEpisodeDate } from "@/features/episodes/components/new-episode-date";
import { severityBand } from "@/features/episodes/domain/episode";
import { DoseList } from "@/features/medications/components/dose-list";
import { symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import type { LocalDate } from "@/lib/dates";
import { episodesOn, severityLevel } from "../domain/calendar";
import { dosesByEpisode } from "../domain/filter";
import { EpisodeEntry } from "./episode-entry";
import { Bars } from "./month-grid";

/** What was recorded on one day: a summary first, then each episode and dose. */
export function DayPanel({ date, today }: { date: LocalDate; today: LocalDate }) {
  const text = useText();
  const { t } = text;
  const records = useRecords();
  const headingId = useId();
  const top = useRef<HTMLDivElement>(null);
  const episodes = episodesOn(records.episodes, date);
  const doses = records.doses.filter((d) => d.takenDate === date);
  const linked = useMemo(() => dosesByEpisode(records.doses), [records.doses]);
  const checkIn = checkInOn(records.checkIns, date);
  const answered = checkIn && isAnswered(checkIn) ? checkIn : null;
  const [checkingIn, setCheckingIn] = useState(false);

  // On a small screen the panel starts below the calendar, out of sight. On
  // opening the page nothing was tapped, so nothing should move.
  useEffect(() => {
    if (document.activeElement?.getAttribute("data-date") === date) {
      top.current?.scrollIntoView({ block: "nearest" });
    }
  }, [date]);

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <div ref={top} className="scroll-mb-40">
        <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
          <h2 id={headingId} className="text-lg font-semibold">
            {text.date(date)}
          </h2>
          {date <= today && (
            <Button asChild variant="outline">
              <Link href="/episodes/new" onNavigate={() => setNewEpisodeDate(date)}>
                {t.rich("history.add", { hidden: (words) => <span className="sr-only">{words}</span> })}
              </Link>
            </Button>
          )}
        </div>
      </div>
      {episodes.length === 0 && doses.length === 0 && !answered && (
        <>
          <p className="text-text-muted">{t("history.nothing")}</p>
          {date <= today && <p className="mt-1 text-sm text-text-muted">{t("history.noMark")}</p>}
        </>
      )}
      {episodes.length > 0 && <DaySummary date={date} />}
      {episodes.length > 0 && (
        <>
          <ul
            aria-label={t("history.episodes")}
            className="mt-3 divide-y divide-border rounded-card border border-border bg-surface p-1 shadow-soft"
          >
            {episodes.map((episode) => (
              <li key={episode.id}>
                <EpisodeEntry
                  episode={episode}
                  doses={linked.get(episode.id) ?? []}
                  customOptions={records.customOptions}
                  withMonth={false}
                />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-text-muted">{t("history.dayOf.open")}</p>
        </>
      )}
      {doses.length > 0 && (
        <>
          <h3 className="mt-4 mb-2 font-medium">{t("history.medication")}</h3>
          <DoseList doses={doses} detailed />
        </>
      )}
      {(answered || (records.profile?.checkInEnabled && date <= today)) && (
        <>
          <h3 className="mt-4 mb-2 font-medium">{t("history.checkIn")}</h3>
          {answered && (
            <p className="break-words">
              {describeCheckIn(text, answered, records.customOptions).join(" · ")}
            </p>
          )}
          <Button variant="outline" className="mt-2" onClick={() => setCheckingIn(true)}>
            {answered ? t("history.changeCheckIn") : t("history.addCheckIn")}
          </Button>
          <CheckInSheet
            date={date}
            today={today}
            open={checkingIn}
            onOpenChange={setCheckingIn}
          />
        </>
      )}
    </section>
  );
}

/**
 * The day at a glance. Worst pain is the highest of the episodes counted for
 * the day, the same rule as the calendar, with its number kept.
 */
function DaySummary({ date }: { date: LocalDate }) {
  const text = useText();
  const { t } = text;
  const { episodes: all, doses: allDoses, customOptions } = useRecords();
  const episodes = episodesOn(all, date);
  const doses = allDoses.filter((d) => d.takenDate === date);
  const migraines = episodes.filter((e) => e.type === "migraine").length;
  const others = episodes.length - migraines;
  const peaks = episodes.flatMap((e) => (e.painPeak === null ? [] : [e.painPeak]));
  const worst = peaks.length > 0 ? Math.max(...peaks) : null;
  const symptoms = [...new Set(episodes.flatMap((e) => e.symptomIds))];
  const medications = [...new Set(doses.map((d) => d.medicationName))];
  const carried = episodes.filter((e) => e.startDate < date).length;
  const rows = [
    {
      name: t("history.dayOf.types"),
      value: [
        migraines > 0 && t("history.dayOf.migraines", { count: migraines }),
        others > 0 && t("history.dayOf.others", { count: others }),
      ]
        .filter(Boolean)
        .join(", "),
    },
    {
      name: t("history.dayOf.worst"),
      value:
        worst === null ? (
          <span className="text-text-muted">{t("common.notRecorded")}</span>
        ) : (
          <span className="inline-flex items-center gap-2">
            <Bars level={severityLevel(worst)} />
            {worst === 0
              ? t("labels.severity.none")
              : t("history.dayOf.worstValue", {
                  value: worst,
                  word: t(`labels.severity.${severityBand(worst)}`),
                })}
          </span>
        ),
    },
    medications.length > 0 && {
      name: t("history.dayOf.medication"),
      value: `${medications.join(", ")} · ${t("units.doses", { count: doses.length })}`,
    },
    symptoms.length > 0 && {
      name: t("history.dayOf.symptoms"),
      value: symptoms.map((id) => symptomLabel(text, id, customOptions)).join(", "),
    },
  ].filter((row) => row !== false);
  return (
    <div className="rounded-card bg-sunk p-4">
      <p className="font-medium">
        {t("units.episodes", { count: episodes.length })}
        {carried > 0 && (
          <span className="block text-sm font-normal text-text-muted">
            {t("history.dayOf.carried", { count: carried })}
          </span>
        )}
      </p>
      <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        {rows.map(({ name, value }) => (
          <div key={name} className="contents">
            <dt className="text-sm text-text-muted sm:pt-0.5">{name}</dt>
            <dd className="mb-1 min-w-0 wrap-anywhere sm:mb-0">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
