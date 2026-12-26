"use client";

import { CircleCheck, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { PageSkeleton } from "@/components/ui/skeleton";
import { DoseList } from "@/features/medications/components/dose-list";
import { symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { useOnline } from "@/features/records/components/use-sync";
import { deleteEpisode } from "../data/episodes";
import { describeDuration, severityText } from "../domain/describe";
import { locationLabel } from "../domain/details";
import { type Episode, EPISODE_TYPES, startedAt, STILL_GOING } from "../domain/episode";
import {
  askedAbout, endNow, endText, episodeName, isLong, soFarText, startText, timeProblem,
} from "../domain/home";
import { WarningPicker } from "./detail-pickers";
import { EarlierPicker } from "./earlier-picker";
import { HeadPreview } from "./head-figure";
import {
  forgetStandIn, forgetStart, isStartedHere, markUndone, standInFor,
} from "./just-started";
import { ImpactPicker } from "./impact-picker";
import { EndOptions } from "./ongoing-card";
import { QuickUpdate } from "./quick-update";
import { WorstPainPicker } from "./severity-picker";
import { ignoreSecondTap } from "./second-tap";
import { Timeline } from "./timeline";
import { useEpisodeEdits } from "./use-episode-edits";

/** The page's episode, from `?id=`. */
export function TrackFromSearch() {
  const id = useSearchParams().get("id") ?? "";
  return <TrackScreen key={id} id={id} />;
}

/**
 * The active migraine workspace (D-60): one tap on Start opens it with the
 * episode already saved. Everything here is optional, saved as it is tapped,
 * and the same page reviews the episode once it has ended.
 */
export function TrackScreen({ id }: { id: string }) {
  const { t } = useText();
  const { episodes, isComplete, status } = useRecords();
  const online = useOnline();
  // Read once: Undo belongs to the visit that started it.
  const [standIn] = useState(() => standInFor(id));
  const [isNew] = useState(() => isStartedHere(id, Date.now()));
  const stored = episodes.find((e) => e.id === id);
  const [seen, setSeen] = useState(false);
  if (stored && !seen) setSeen(true);
  useEffect(() => {
    if (stored) forgetStandIn(id);
  }, [stored, id]);

  // Once stored, gone means deleted, here or on another device.
  const episode = stored ?? (seen ? undefined : standIn);
  if (!episode) {
    // Offline, this device's copy is all there is, once it has loaded.
    if (!seen && (status === "loading" || (!isComplete && online))) {
      return <PageSkeleton label={t("common.loading")} />;
    }
    return (
      <Page title={t("episode.notFound")}>
        <p>{isComplete || seen ? t("episode.maybeDeleted") : t("episode.notOnDevice")}</p>
        <Button asChild className="mt-4">
          <Link href="/home">{t("nav.goHome")}</Link>
        </Button>
      </Page>
    );
  }
  return <Workspace episode={episode} isNew={isNew} />;
}

function Workspace({
  episode: stored,
  isNew,
}: {
  episode: Episode;
  isNew: boolean;
}) {
  const text = useText();
  const { t } = text;
  const { userId, doses } = useRecords();
  const router = useRouter();
  const [episode, save, sending] = useEpisodeEdits(stored);
  const now = useNow();
  const [first] = useState(() => ({
    startAt: stored.startAt,
    startPrecision: stored.startPrecision,
    startDate: stored.startDate,
  }));
  const [endedHere, setEndedHere] = useState<ReturnType<typeof endNow> | null>(null);
  const [changingType, setChangingType] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  // Otherwise the first control, Undo, would take the focus and the next Enter.
  useLayoutEffect(() => heading.current?.focus(), []);

  const ended = episode.status === "ended";
  const name = episodeName(text, episode.type);
  const own = doses.filter((d) => d.episodeId === episode.id);
  const untouched = episode.updates.length === 0 && own.length === 0;
  const soFar = !ended && soFarText(text, episode, now);

  const end = (event: React.MouseEvent) => {
    ignoreSecondTap(event);
    const next = endNow(episode, new Date());
    save(next);
    setEndedHere(next);
    heading.current?.focus();
  };

  return (
    <Page
      title={
        ended
          ? t("home.startedLabel", { name, when: startText(text, episode, now) })
          : t("home.since", { name, when: startText(text, episode, now) })
      }
      back={{ href: "/home", label: t("nav.home") }}
      wide
    >
      <div
        ref={heading}
        tabIndex={-1}
        role="status"
        className="-mt-3 mb-4 min-h-9 text-text-muted outline-none sm:-mt-5"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {soFar && <span>{soFar}</span>}
        </div>
      </div>

      {isNew && !ended && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-card bg-primary-soft p-4">
          <CircleCheck aria-hidden className="size-6 shrink-0 text-primary-strong" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {t("track.started", { when: startText(text, episode, now) })}
            </p>
            <p className="text-text-muted">{t("track.startedNote")}</p>
          </div>
          {untouched && (
            <Button
              variant="outline"
              size="lg"
              onClick={(event) => {
                ignoreSecondTap(event);
                // Waiting changes would otherwise be sent to a deleted episode.
                sending.discard();
                deleteEpisode(userId, episode.id, doses);
                forgetStart(episode.id);
                markUndone();
                router.replace("/home");
              }}
            >
              {t("common.undo")}
            </Button>
          )}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          {ended ? (
            <Review
              episode={episode}
              endedHere={endedHere}
              // Later, the end is known or was already called unknown.
              long={endedHere !== null && isLong(episode, now)}
              save={save}
              onUndo={() => {
                save(STILL_GOING);
                setEndedHere(null);
                heading.current?.focus();
              }}
            />
          ) : (
            <QuickUpdate episode={episode} save={save} now={now} />
          )}
          {!ended && (
            <div>
              <Button size="lg" className="h-auto min-h-16 w-full rounded-2xl text-lg" onClick={end}>
                {t("track.end")}
              </Button>
              <p className="mt-2 text-sm text-text-muted">{t("track.endNote")}</p>
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-6">
          <Timeline
            episode={episode}
            save={save}
            startEditor={
              <EarlierPicker
                label={t("quickLog.startedEarlier")}
                from={first.startPrecision === "dateOnly" ? null : first.startAt}
                current={episode.startPrecision === "dateOnly" ? null : episode.startAt}
                fallbackDate={episode.startDate}
                timeZone={episode.timeZone}
                problem={(at) =>
                  timeProblem({ ...episode, ...startedAt(at, episode.timeZone) }, new Date())
                }
                onPick={(at, precision) => save(startedAt(at, episode.timeZone, precision))}
                onReset={() => save(first)}
              />
            }
          />
          <Link
            href={`/episodes/${episode.id}`}
            className="flex min-h-16 items-center gap-3 rounded-card bg-secondary p-4 outline-none transition-colors hover:bg-sunk focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t("track.moreDetails")}</span>
              <span className="block text-sm">{t("track.moreDetailsNote")}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
          <div>
            <Button
              variant="ghost"
              className="-ml-4 text-primary-strong"
              aria-expanded={changingType}
              onClick={() => setChangingType(!changingType)}
            >
              {episode.type === "migraine" ? t("track.notMigraine") : t("track.changeType")}
            </Button>
            {changingType && (
              <div role="group" aria-label={t("common.type")} className="mt-2 flex flex-wrap gap-2">
                {EPISODE_TYPES.map((type) => (
                  <Chip key={type} pressed={episode.type === type} onClick={() => save({ type })}>
                    {t(`labels.type.${type}`)}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}

/**
 * After "It's over": correct the end, answer what only makes sense once it has
 * passed, and leave. Every question can be skipped (D-70).
 */
function Review({
  episode,
  endedHere,
  long,
  save,
  onUndo,
}: {
  episode: Episode;
  endedHere: ReturnType<typeof endNow> | null;
  long: boolean;
  save: (changes: Partial<Episode>) => void;
  onUndo: () => void;
}) {
  const text = useText();
  const { t } = text;
  const { customOptions, doses } = useRecords();
  const own = doses.filter((d) => d.episodeId === episode.id);
  const asked = askedAbout(doses, episode.id);
  const duration = describeDuration(text, episode);
  const rows: [string, React.ReactNode][] = [
    [t("track.worst"), episode.painPeak === null ? null : severityText(text, episode.painPeak)],
    [t("track.tabs.where"), episode.painLocationIds.map((id) => locationLabel(text, id)).join(", ")],
    [
      t("track.tabs.symptoms"),
      episode.symptomIds.map((id) => symptomLabel(text, id, customOptions)).join(", "),
    ],
    [t("track.medicationTaken"), [...new Set(own.map((d) => d.medicationName))].join(", ")],
  ];
  return (
    <section aria-labelledby="review" className="space-y-5">
      <div className="rounded-card border border-border bg-surface p-4 shadow-soft sm:p-5">
        <h2 id="review" className="text-xl font-semibold">
          {t("track.review")}
        </h2>
        <p className="text-text-muted">{t("track.reviewNote")}</p>
        <p className="mt-3 font-medium">
          {episode.endDate
            ? t("home.ended", { when: endText(text, episode, new Date()) ?? "" })
            : t("home.endedUnknown")}
          {duration && ` ${t("episode.lasted", { duration })}`}
        </p>
        <div className="mt-4">
          <EndOptions episode={episode} first={endedHere} long={long} save={save} />
          <p className="mt-2 text-sm text-text-muted">{t("track.sleepHint")}</p>
        </div>
        <div className="mt-6 space-y-6 border-t border-border pt-4">
          <p className="text-text-muted">{t("track.questionsNote")}</p>
          <div>
            <h3 className="mb-2 font-semibold">{t("track.worstQuestion")}</h3>
            <WorstPainPicker episode={episode} save={save} />
          </div>
          {asked.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">{t("track.helpedQuestion")}</h3>
              <DoseList doses={asked} />
            </div>
          )}
          <div>
            <h3 className="mb-2 font-semibold">{t("track.impactQuestion")}</h3>
            <ImpactPicker value={episode.impact} onChange={(impact) => save({ impact })} />
          </div>
          <div>
            <h3 className="mb-2 font-semibold">{t("episode.warningQuestion")}</h3>
            <WarningPicker value={episode.warning} onChange={(warning) => save({ warning })} />
          </div>
        </div>
        <dl className="mt-5 grid gap-3">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-start gap-3">
              <dt className="w-32 shrink-0 font-medium">{label}</dt>
              <dd className="min-w-0 flex-1 break-words text-text-muted">
                {value || t("common.notRecorded")}
              </dd>
            </div>
          ))}
        </dl>
        {episode.painLocationIds.length > 0 && (
          <HeadPreview ids={episode.painLocationIds} />
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="outline" size="lg" onClick={onUndo}>
            {t("common.undo")}
          </Button>
          <Button asChild size="lg" className="flex-1">
            <Link href="/home">{t("track.backHome")}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/** The time to the minute, so "so far" and the 72-hour question stay right. */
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
  return now;
}
