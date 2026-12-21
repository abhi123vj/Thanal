"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CheckInSheet } from "@/features/check-ins/components/check-in-sheet";
import { checkInOn, isAnswered } from "@/features/check-ins/domain/check-in";
import { describeCheckIn } from "@/features/check-ins/domain/describe";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { EpisodeRow } from "@/features/episodes/components/episode-row";
import { setNewEpisodeDate } from "@/features/episodes/components/new-episode-date";
import { DoseList } from "@/features/medications/components/dose-list";
import { useRecords } from "@/features/records/components/records-provider";
import type { LocalDate } from "@/lib/dates";
import { episodesOn } from "../domain/calendar";

/** What was recorded on one day. */
export function DayPanel({ date, today }: { date: LocalDate; today: LocalDate }) {
  const text = useText();
  const { t } = text;
  const records = useRecords();
  const headingId = useId();
  const top = useRef<HTMLDivElement>(null);
  const episodes = episodesOn(records.episodes, date);
  const doses = records.doses.filter((d) => d.takenDate === date);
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
    <section aria-labelledby={headingId} className="mt-6">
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
        <p className="text-text-muted">{t("history.nothing")}</p>
      )}
      {episodes.length > 0 && (
        <ul aria-label={t("history.episodes")} className="space-y-2">
          {episodes.map((episode) => (
            <li key={episode.id}>
              <EpisodeRow episode={episode} />
            </li>
          ))}
        </ul>
      )}
      {doses.length > 0 && (
        <>
          <h3 className="mt-4 mb-2 font-medium">{t("history.medication")}</h3>
          <DoseList doses={doses} />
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
