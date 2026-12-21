"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { localDateOf } from "@/lib/dates";
import { useSavedText } from "@/features/records/components/sync-status";
import {
  ENDED_UNKNOWN, endedAt, type Episode, severityWord, STILL_GOING,
} from "../domain/episode";
import {
  endNow, endText, episodeName, isLong, soFarText, startText, timeProblem,
} from "../domain/home";
import { EarlierPicker } from "./earlier-picker";
import { HeadPreview } from "./head-figure";
import { ignoreSecondTap } from "./second-tap";
import { useEpisodeEdits } from "./use-episode-edits";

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
  onUpdate,
  onEnded,
  onDone,
}: {
  episode: Episode;
  now: Date;
  onUpdate: (opener: HTMLElement) => void;
  onEnded: () => void;
  onDone: () => void;
}) {
  const [episode, save] = useEpisodeEdits(stored);
  const [quietUntil, setQuietUntil] = useState(() => readQuietUntil(stored.id));
  const heading = useRef<HTMLHeadingElement>(null);
  const [end, setEnd] = useState<ReturnType<typeof endNow> | null>(null);
  const savedText = useSavedText(episode.id);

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

  const name = episodeName(episode.type);
  const ended = episode.status === "ended";
  const asking = !ended && isLong(episode, now) && now.getTime() >= quietUntil;
  const ending = endText(episode, now);
  const facts = [
    !ended && soFarText(episode, now),
    episode.painPeak !== null &&
      (episode.painPeak === 0
        ? severityWord(0)
        : `Severity ${episode.painPeak}, ${severityWord(episode.painPeak)}`),
  ].filter(Boolean);
  return (
    <Card
      aria-label={`${name}, started ${startText(episode, now)}`}
      className={episode.type === "migraine" ? "bg-migraine-soft" : "bg-primary-soft"}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
            {name} since {startText(episode, now)}
          </h2>
          {facts.length > 0 && <p className="text-text-muted">{facts.join(" · ")}</p>}
        </div>
        {episode.painLocationIds.length > 0 && <HeadPreview ids={episode.painLocationIds} />}
      </div>
      <p role="status" className="empty:hidden">
        {ended && `Ended${ending ? ` ${ending}` : ". The time is not recorded"}. ${savedText}`}
      </p>
      {ended ? (
        <div className="mt-4 space-y-4">
          <EndOptions
            episode={episode}
            first={end}
            long={isLong(episode, now)}
            save={save}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={(event) => swap(event, () => save(STILL_GOING))}
            >
              Undo
            </Button>
            <Button
              size="lg"
              className="flex-1"
              onClick={(event) => {
                ignoreSecondTap(event);
                onDone();
              }}
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <>
          {asking && <p className="mt-1">Is this still going on?</p>}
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
                Still going
              </Button>
            ) : (
              <Button
                variant="outline"
                size="lg"
                className="flex-1"
                onClick={(event) => onUpdate(event.currentTarget)}
              >
                Update
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={finish}>
              It&apos;s over
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function EndOptions({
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
  // After days, "now" is probably not when it ended, so the choice is shown.
  const [earlier, setEarlier] = useState(long);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="lg"
          aria-expanded={earlier}
          onClick={() => setEarlier(!earlier)}
        >
          Ended earlier?
        </Button>
        <Button variant="outline" size="lg" onClick={() => save(ENDED_UNKNOWN)}>
          Not sure when
        </Button>
      </div>
      {earlier && (
        <EarlierPicker
          label="Ended earlier"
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
