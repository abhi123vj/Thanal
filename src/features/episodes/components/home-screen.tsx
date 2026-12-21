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
          <p className="text-text-muted">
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
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={(event) => {
              opener.current = event.currentTarget;
              setLoggingDose(true);
            }}
          >
            <Pill aria-hidden />
            {t("home.logMedication")}
          </Button>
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
              <p className="text-text-muted">
                {t("home.firstUse")}
              </p>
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
              <ul className="space-y-2">
                {episodes.slice(0, 3).map((episode) => (
                  <li key={episode.id}>
                    <EpisodeRow episode={episode} />
                  </li>
                ))}
              </ul>
            </section>
            <Link
              href="/insights"
              className="flex min-h-14 items-center gap-3 rounded-card border border-border bg-secondary p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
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
