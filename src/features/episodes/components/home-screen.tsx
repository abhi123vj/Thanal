"use client";

import { Pill } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { ThemeSwitch } from "@/features/account/components/theme-switch";
import { CheckInCard } from "@/features/check-ins/components/check-in-card";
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

/** `created` stands in until the records include the new episode. */
type OpenSheet = { id: string; isNew: boolean; created: Episode | null };

export function HomeScreen() {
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

  return (
    <Page
      title="Thanal"
      subtitle={
        ongoing.length > 0
          ? "Go gently. Every tap is saved."
          : greeting(localTimeOf(now, deviceTimeZone()))
      }
      actions={<ThemeSwitch />}
    >
      <div className="space-y-4">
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
          {undone && "Start undone."}
        </p>
        <StartButton ref={startButton} another={ongoing.length > 0} onClick={start} />
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          onClick={(event) => {
            opener.current = event.currentTarget;
            setLoggingDose(true);
          }}
        >
          <Pill aria-hidden />
          Log medication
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
        {ongoing.length === 0 && <CheckInCard today={localDateOf(now, deviceTimeZone())} />}
        {episodes.length > 0 ? (
          <>
            <MonthOverview />
            <section aria-labelledby="recent">
              <h2 id="recent" className="mb-2 text-lg font-semibold">
                Recent episodes
              </h2>
              <ul className="space-y-2">
                {episodes.slice(0, 3).map((episode) => (
                  <li key={episode.id}>
                    <EpisodeRow episode={episode} />
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          isComplete && (
            <p className="text-text-muted">
              One tap saves the time an attack starts. Everything else can wait.
            </p>
          )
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
