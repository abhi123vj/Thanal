"use client";

import { cn } from "cn";
import { Check, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { localDateOf } from "@/lib/dates";
import {
  durationOf, ENDED_UNKNOWN, endedAt, type Episode, severityBand, STILL_GOING,
} from "../domain/episode";
import {
  endNow, endText, episodeName, isLong, soFarText, startText, timeProblem,
} from "../domain/home";
import { describeDuration, severityText } from "../domain/describe";
import { EarlierPicker } from "./earlier-picker";
import { HeadPreview } from "./head-figure";
import { PassedScene, skyAt } from "./passed-scene";
import { ignoreSecondTap } from "./second-tap";
import { useEpisodeEdits } from "./use-episode-edits";
import { trackHref } from "./track-href";

const DAY_MS = 86_400_000;
/** This device only. Sign-out clears every key that starts with "thanal:". */
const quietKey = (id: string) => `thanal:still-going:${id}`;

function readQuietUntil(id: string): number {
  try {
    return Number(localStorage.getItem(quietKey(id)));
  } catch {
    return 0; // Storage is blocked: ask again next time.
  }
}
function writeQuietUntil(id: string, until: number) {
  try {
    localStorage.setItem(quietKey(id), String(until));
  } catch {
    // As above.
  }
}

/** An ongoing episode, or one ended here a moment ago that may need a correction. */
export function OngoingCard({
  episode: stored,
  now,
  onEnded,
  onDone,
}: {
  episode: Episode;
  now: Date;
  onEnded: () => void;
  onDone: () => void;
}) {
  const text = useText();
  const { t } = text;
  const [episode, save] = useEpisodeEdits(stored);
  const [quietUntil, setQuietUntil] = useState(() => readQuietUntil(stored.id));
  const heading = useRef<HTMLHeadingElement>(null);
  const [end, setEnd] = useState<ReturnType<typeof endNow> | null>(null);

  /** The tapped button is about to go, so the focus moves to the heading. */
  function swap(event: React.MouseEvent, change: () => void) {
    ignoreSecondTap(event);
    change();
    heading.current?.focus();
  }
  const finish = (event: React.MouseEvent) =>
    swap(event, () => {
      const next = endNow(episode, new Date());
      save(next);
      setEnd(next);
      onEnded();
    });

  const name = episodeName(text, episode.type);
  const ended = episode.status === "ended";
  const asking = !ended && isLong(episode, now) && now.getTime() >= quietUntil;
  const ending = endText(text, episode, now);
  const started = startText(text, episode, now);
  const peak = episode.painPeak;
  const severity =
    peak === null
      ? null
      : ended || peak === 0
        ? severityText(text, peak)
        : t("labels.severity.named", { value: peak, word: t(`labels.severity.${severityBand(peak)}`) });
  const facts = [ended ? name : soFarText(text, episode, now), severity].filter(Boolean).join(" · ");
  const sky = ended ? skyAt(episode.endAt ?? now, episode.timeZone) : undefined;
  const ms = durationOf(episode);
  return (
    <Card
      aria-label={t("home.startedLabel", { name, when: started })}
      data-sky={sky}
      className={
        sky
          ? "overflow-hidden bg-(--sky)"
          : episode.type === "migraine" ? "bg-migraine-soft" : "bg-secondary"
      }
    >
      <div
        className={cn(
          "flex items-start justify-between gap-3",
          sky && "relative -mx-4 -mt-4 px-4 pt-3 pb-3 sm:-mx-5 sm:-mt-5 sm:px-5",
        )}
      >
        {sky && <PassedScene sky={sky} />}
        <div className={cn("min-w-0", sky && "relative pr-20")}>
          <h2
            ref={heading}
            tabIndex={-1}
            className={cn("outline-none", ended ? "font-display text-2xl" : "text-xl font-semibold")}
          >
            {ended ? t("home.passed") : t("home.since", { name, when: started })}
          </h2>
          {facts && <p className="text-text-muted">{facts}</p>}
        </div>
        {!ended && episode.painLocationIds.length > 0 && <HeadPreview ids={episode.painLocationIds} />}
      </div>
      {/* The ground under the hills: start, end and duration in one line. */}
      <p
        role="status"
        className={cn(
          "empty:hidden",
          sky &&
            "-mx-4 flex flex-wrap items-baseline justify-between gap-x-2 bg-(--sky-ground) px-4 py-2 sm:-mx-5 sm:px-5",
        )}
      >
        {ended && (
          <>
            <span aria-hidden className="text-sm font-medium tabular-nums min-[26rem]:text-base">
              {started} → {ending ?? "?"}
              {ms !== null && ` · ${text.duration(ms)}`}
            </span>
            <span className="sr-only">
              {ending ? t("home.ended", { when: ending }) : t("home.endedUnknown")}
              {ms !== null && ` ${t("episode.lasted", { duration: describeDuration(text, episode) ?? "" })}.`}
            </span>
          </>
        )}
      </p>
      {ended ? (
        <div className="mt-3 space-y-2">
          <EndOptions
            episode={episode}
            first={end}
            long={isLong(episode, now)}
            save={save}
          />
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href={trackHref(episode.id)}>{t("home.reviewQuestions")}</Link>
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="lg"
              className="rounded-full px-4 hover:bg-surface"
              onClick={(event) => swap(event, () => save(STILL_GOING))}
            >
              <Undo2 aria-hidden />
              {t("common.undo")}
            </Button>
            <Button
              size="lg"
              className="flex-1 rounded-full border-transparent bg-(--sky-strong) text-[#fbf8f2] hover:border-transparent hover:opacity-90"
              onClick={(event) => {
                ignoreSecondTap(event);
                onDone();
              }}
            >
              <Check aria-hidden />
              {t("common.done")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {asking && <p className="mt-1">{t("home.stillGoingQuestion")}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {asking ? (
              <Button
                variant="outline"
                size="lg"
                className="flex-1"
                onClick={(event) =>
                  swap(event, () => {
                    const until = Date.now() + DAY_MS;
                    writeQuietUntil(episode.id, until);
                    setQuietUntil(until);
                  })
                }
              >
                {t("home.stillGoing")}
              </Button>
            ) : (
              // The workspace, where updates are added and reviewed (D-60).
              <Button asChild variant="outline" size="lg" className="flex-1">
                <Link href={trackHref(episode.id)}>{t("home.update")}</Link>
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={finish}>
              {t("home.over")}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

/** After "It's over": when it ended, if not now. */
export function EndOptions({
  episode,
  first,
  long,
  save,
}: {
  episode: Episode;
  /** What "It's over" saved. */
  first: ReturnType<typeof endNow> | null;
  long: boolean;
  save: (changes: Partial<Episode>) => void;
}) {
  const { t } = useText();
  // After days, "now" is probably not when it ended, so the choice is shown.
  const [earlier, setEarlier] = useState(long);
  const unknown = episode.endDate === null;
  /** Open for days, so "now" was not assumed (D-70), but it may be true. */
  const askNow = long && unknown && first !== null;
  const half = (chosen: boolean) =>
    cn("min-h-12 rounded-[1.25rem] px-1 text-[0.9375rem]", chosen && "bg-primary ring-1 ring-primary-strong ring-inset");
  return (
    <div className="space-y-3">
      {/* One control in two halves: both answer "when did it end?" */}
      <div className="grid grid-cols-2 gap-1 rounded-3xl border border-control bg-surface p-1">
        <Button
          variant="ghost"
          aria-expanded={earlier}
          className={half(earlier)}
          onClick={() => setEarlier(!earlier)}
        >
          {t("home.endedEarlierQuestion")}
        </Button>
        <Button
          variant="ghost"
          aria-pressed={unknown}
          className={half(unknown)}
          onClick={() => {
            setEarlier(false);
            save(ENDED_UNKNOWN);
          }}
        >
          {t("home.notSureWhen")}
        </Button>
      </div>
      {askNow && (
        <>
          <p>{t("home.whenEnded")}</p>
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={() => {
              setEarlier(false);
              save(endedAt(new Date(), episode.timeZone));
            }}
          >
            {t("home.endedJustNow")}
          </Button>
        </>
      )}
      {earlier && (
        <EarlierPicker
          label={t("home.endedEarlier")}
          from={first?.endAt ?? null}
          current={episode.endAt}
          fallbackDate={episode.endDate ?? localDateOf(new Date(), episode.timeZone)}
          timeZone={episode.timeZone}
          problem={(at) => timeProblem({ ...episode, ...endedAt(at, episode.timeZone) }, new Date())}
          onPick={(at, precision) => save(endedAt(at, episode.timeZone, precision))}
          onReset={() => first && save(first)}
        />
      )}
    </div>
  );
}
