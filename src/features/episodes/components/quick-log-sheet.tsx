"use client";

import {
  ArrowLeftRight, ChevronDown, ChevronRight, Clock, type LucideIcon, MapPin, Pill,
} from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet } from "@/components/ui/sheet";
import { DoseList } from "@/features/medications/components/dose-list";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { SymptomPicker } from "@/features/options/components/symptom-picker";
import { useRecords } from "@/features/records/components/records-provider";
import { useSavedText } from "@/features/records/components/sync-status";
import { deleteEpisode } from "../data/episodes";
import { locationLabel } from "../domain/details";
import { type Episode, EPISODE_TYPES, startedAt, TYPE_LABELS } from "../domain/episode";
import { episodeName, startText, timeProblem } from "../domain/home";
import { EarlierPicker } from "./earlier-picker";
import { LocationPicker } from "./head-map";
import { ignoreSecondTap } from "./second-tap";
import { SeverityPicker } from "./severity-picker";
import { useEpisodeEdits } from "./use-episode-edits";

/** Mount it to open it. The episode is already saved, so it can close any time. */
export function QuickLogSheet({
  episode: stored,
  isNew,
  isStored,
  now,
  onClose,
}: {
  episode: Episode;
  /** Just started here, so it can be undone. */
  isNew: boolean;
  /** False for the instant before the records include a new episode. */
  isStored: boolean;
  now: Date;
  onClose: (result: "done" | "undone") => void;
}) {
  const { userId, doses } = useRecords();
  const [episode, save] = useEpisodeEdits(stored);
  const savedText = useSavedText(episode.id);
  const [first] = useState({
    startAt: stored.startAt,
    startPrecision: stored.startPrecision,
    startDate: stored.startDate,
  });
  const [loggingDose, setLoggingDose] = useState(false);
  const doseButton = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLDivElement>(null);
  // Otherwise the first control, Undo, would take the focus and the next Enter.
  useLayoutEffect(() => status.current?.focus(), []);

  const linked = doses.filter((d) => d.episodeId === episode.id);
  const name = episodeName(episode.type);
  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => !open && onClose("done")}
        title={name}
        // In the header, so it stays in view while the rest scrolls.
        description={
          <div className="flex items-start justify-between gap-2">
            <div ref={status} role="status" tabIndex={-1} className="min-w-0 text-text outline-none">
              <p>Started {startText(episode, now)}.</p>
              {/* Its own line, so that nothing below moves when it changes. */}
              <p className="min-h-6 text-text-muted">{isStored && savedText}</p>
            </div>
            {isNew && (
              <Button
                variant="outline"
                size="lg"
                onClick={(event) => {
                  ignoreSecondTap(event);
                  deleteEpisode(userId, episode.id, doses);
                  onClose("undone");
                }}
              >
                Undo
              </Button>
            )}
          </div>
        }
        footer={
          <Button
            size="lg"
            className="w-full"
            onClick={(event) => {
              ignoreSecondTap(event);
              onClose("done");
            }}
          >
            Done
          </Button>
        }
      >
        <div className="space-y-6">
          <section>
            <h3 className="mb-2 font-medium">Severity</h3>
            <SeverityPicker
              value={episode.painPeak}
              onChange={(painPeak) => save({ painPeak })}
            />
          </section>
          <section>
            <h3 className="mb-2 font-medium">Symptoms</h3>
            <SymptomPicker
              value={episode.symptomIds}
              onChange={(symptomIds) => save({ symptomIds })}
            />
          </section>
          <div className="space-y-2">
            <Reveal
              icon={MapPin}
              label="Where does it hurt?"
              value={episode.painLocationIds.map(locationLabel).join(", ")}
            >
              <LocationPicker
                value={episode.painLocationIds}
                onChange={(painLocationIds) => save({ painLocationIds })}
              />
            </Reveal>
            <Reveal
              icon={ArrowLeftRight}
              label={episode.type === "migraine" ? "Not a migraine?" : "Change the type"}
            >
              <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
                {EPISODE_TYPES.map((type) => (
                  <Chip key={type} pressed={episode.type === type} onClick={() => save({ type })}>
                    {TYPE_LABELS[type]}
                  </Chip>
                ))}
              </div>
            </Reveal>
            <Reveal icon={Clock} label="Started earlier?">
              <EarlierPicker
                label="Started earlier"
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
            </Reveal>
            <Button
              ref={doseButton}
              variant="outline"
              size="lg"
              className="h-auto min-h-12 w-full justify-start gap-3 px-3"
              onClick={() => setLoggingDose(true)}
            >
              <Pill aria-hidden className="size-5 text-primary-strong" />
              Took medication
            </Button>
          </div>
          {linked.length > 0 && <DoseList doses={linked} />}
          <Button asChild variant="ghost" size="lg" className="w-full text-primary-strong">
            <Link href={`/episodes/${episode.id}`}>
              Add more details
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </div>
      </Sheet>
      <DoseSheet
        open={loggingDose}
        onOpenChange={(open) => {
          setLoggingDose(open);
          if (!open) setTimeout(() => doseButton.current?.focus());
        }}
        episodeId={episode.id}
      />
    </>
  );
}

/** Closed until asked for, so the sheet opens with only the two quick questions. */
function Reveal({
  icon: Icon,
  label,
  value,
  children,
}: {
  icon: LucideIcon;
  label: string;
  /** What was chosen, shown while closed. */
  value?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          className="h-auto min-h-12 w-full gap-3 px-3 text-left whitespace-normal"
        >
          <Icon aria-hidden className="size-5 text-primary-strong" />
          <span className="min-w-0 flex-1">
            {label}
            {!open && value && (
              <span className="block text-sm font-normal break-words text-text-muted">{value}</span>
            )}
          </span>
          <ChevronDown
            aria-hidden
            className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="py-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}
