"use client";

import { ChartColumn, ChevronRight, Pill } from "lucide-react";
import Link from "next/link";
import { memo, useDeferredValue, useEffect, useRef, useState } from "react";
import { LanguageSwitch } from "@/components/language-switch";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { IconBadge } from "@/components/ui/icon-badge";
import { SectionHeading } from "@/components/ui/section-heading";
import { ThemeSwitch } from "@/features/account/components/theme-switch";
import { CheckInCard } from "@/features/check-ins/components/check-in-card";
import { MonthPreview } from "@/features/history/components/month-preview";
import { MonthOverview } from "@/features/insights/components/month-overview";
import { ProfileHead } from "@/features/landing/components/profile-head";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, localDateOf, localTimeOf } from "@/lib/dates";
import { createEpisode, updateEpisode } from "../data/episodes";
import { type Episode, newEpisode } from "../domain/episode";
import { episodeToComplete, greeting } from "../domain/home";
import { AddDetailsCard } from "./add-details-card";
import { EpisodeRow } from "./episode-row";
import { OngoingCard } from "./ongoing-card";
import { QuickLogSheet } from "./quick-log-sheet";
import { ignoreSecondTap } from "./second-tap";
import { StartButton } from "./start-button";

// They depend only on the records, so opening a sheet need not draw them again.
const Overview = memo(MonthOverview);
const Calendar = memo(MonthPreview);
const NOTHING_MARKED: ReadonlySet<string> = new Set();

/** `created` stands in until the records include the new episode. */
type OpenSheet = { id: string; isNew: boolean; created: Episode | null };

export function HomeScreen() {
  const text = useText();
  const { t } = text;
  const { userId, episodes, isComplete } = useRecords();
  const [now, setNow] = useNow();
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [loggingDose, setLoggingDose] = useState(false);
  const [endedHere, setEndedHere] = useState<readonly string[]>([]);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [undone, setUndone] = useState(false);
  const starting = useRef(false);
  const startButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const stored = sheet && episodes.find((e) => e.id === sheet.id);
  if (sheet?.created && stored) setSheet({ ...sheet, created: null });
  // Neither, once it was stored, means it was deleted on another device.
  const open = stored ?? sheet?.created;
  if (sheet && !open) setSheet(null);
  useEffect(() => {
    if (!sheet) starting.current = false;
  }, [sheet]);

  function start(event: React.MouseEvent<HTMLButtonElement>) {
    // A ref, because two taps can arrive before the first one has rendered.
    if (starting.current) return;
    ignoreSecondTap(event);
    const at = new Date();
    const fields = newEpisode(at, deviceTimeZone());
    const id = createEpisode(userId, fields);
    starting.current = true;
    opener.current = event.currentTarget;
    setNow(at);
    setUndone(false);
    setSheet({ id, isNew: true, created: { id, ...fields } });
  }
  function closeSheet(result: "done" | "undone") {
    setSheet(null);
    setUndone(result === "undone");
    returnFocus();
  }
  // After the sheet has let go of the focus.
  const returnFocus = () => setTimeout(() => opener.current?.focus({ preventScroll: true }));

  const ongoing = episodes.filter((e) => e.status === "ongoing");
  const cards = episodes.filter((e) => e.status === "ongoing" || endedHere.includes(e.id));
  const toComplete =
    promptDismissed || cards.length > 0 ? null : episodeToComplete(episodes, now);

  const today = localDateOf(now, deviceTimeZone());
  // After a first episode the panels appear, but only once the sheet has opened.
  const hasEpisodes = useDeferredValue(episodes.length > 0);

  return (
    <Page
      title={t(`home.greeting.${greeting(localTimeOf(now, deviceTimeZone()))}`)}
      subtitle={text.weekday(today)}
      wide={hasEpisodes}
      actions={
        <div className="flex items-center gap-1">
          {/* On a phone the side bar, which also has it, is not there. */}
          <LanguageSwitch compact className="lg:hidden" />
          <ThemeSwitch />
        </div>
      }
    >
      {/* In reading order on a phone. The second column starts at 1024 px. */}
      <div className={hasEpisodes ? "grid items-start gap-4 lg:grid-cols-2 lg:gap-6" : ""}>
        <div className="min-w-0 space-y-4">
          {/*
            Today: what is happening, and the two things to do about it. Compact
            on a phone, so that the start button stays above where the quick-log
            sheet's severity numbers appear (start-button.tsx).
          */}
          <div className="space-y-2 rounded-[2rem] bg-sunk p-2.5 pt-2 sm:space-y-3 sm:p-5">
            <p className="px-1 text-text-muted">
              {ongoing.length > 0 ? t("home.gently") : t("home.noEpisode")}
            </p>
            {cards.map((episode) => (
              <OngoingCard
                key={episode.id}
                episode={episode}
                now={now}
                onUpdate={(button) => {
                  opener.current = button;
                  setSheet({ id: episode.id, isNew: false, created: null });
                }}
                onEnded={() => {
                  setNow(new Date());
                  setEndedHere([...endedHere, episode.id]);
                }}
                onDone={() => {
                  setEndedHere(endedHere.filter((id) => id !== episode.id));
                  startButton.current?.focus({ preventScroll: true });
                }}
              />
            ))}
            <p role="status" className="sr-only">
              {undone && t("home.startUndone")}
            </p>
            <StartButton ref={startButton} another={ongoing.length > 0} onClick={start} />
            <Button
              variant="outline"
              size="lg"
              className="w-full rounded-2xl"
              onClick={(event) => {
                opener.current = event.currentTarget;
                setLoggingDose(true);
              }}
            >
              <Pill aria-hidden className="text-primary-strong" />
              {t("home.logMedication")}
            </Button>
          </div>
          {toComplete && (
            <AddDetailsCard
              episode={toComplete}
              onDismiss={(event) => {
                ignoreSecondTap(event);
                updateEpisode(userId, toComplete, { detailsDismissed: true });
                // One question a visit: do not move on to the next episode.
                setPromptDismissed(true);
                startButton.current?.focus({ preventScroll: true });
              }}
            />
          )}
          {/* Never during an attack, which must not be interrupted. */}
          {ongoing.length === 0 && <CheckInCard today={today} />}
          {hasEpisodes ? (
            <Overview />
          ) : (
            isComplete && (
              // A first visit: one sentence, and the drawing from the front page.
              <div className="flex flex-col items-center gap-6 pt-2 sm:flex-row sm:items-center">
                <p className="text-text-muted sm:flex-1">{t("home.firstUse")}</p>
                <ProfileHead marked={NOTHING_MARKED} className="w-40 shrink-0 opacity-90 sm:w-36" />
              </div>
            )
          )}
        </div>
        {hasEpisodes && (
          <div className="min-w-0 space-y-4">
            <Calendar />
            <section aria-labelledby="recent">
              <SectionHeading
                id="recent"
                title={t("home.recent")}
                link={{ href: "/history", label: t("home.seeAll") }}
              />
              <ul className="divide-y divide-border rounded-card border border-border bg-surface p-1.5 shadow-soft">
                {episodes.slice(0, 3).map((episode) => (
                  <li key={episode.id} className="py-0.5">
                    <EpisodeRow episode={episode} plain />
                  </li>
                ))}
              </ul>
            </section>
            <Link
              href="/insights"
              className="flex min-h-14 items-center gap-3 rounded-card bg-secondary p-4 outline-none transition-colors hover:bg-sunk focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <IconBadge icon={ChartColumn} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t("home.trends")}</span>
                <span className="block text-sm">{t("home.trendsNote")}</span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </div>
        )}
      </div>
      {sheet && open && (
        <QuickLogSheet
          key={sheet.id}
          episode={open}
          isNew={sheet.isNew}
          isStored={Boolean(stored)}
          now={now}
          onClose={closeSheet}
        />
      )}
      <DoseSheet
        open={loggingDose}
        onOpenChange={(next) => {
          setLoggingDose(next);
          if (!next) returnFocus();
        }}
        episodeId={ongoing[0]?.id ?? null}
      />
    </Page>
  );
}

/** The time to the minute, so "today" and the 72-hour question stay right. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return [now, setNow] as const;
}
