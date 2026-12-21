"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { ignoreSecondTap } from "@/features/episodes/components/second-tap";
import { useRecords } from "@/features/records/components/records-provider";
import { updateDose } from "../data/medications";
import { describeTaken } from "../domain/doses";
import { type Dose, EFFECTS } from "../domain/medication";
import { DoseSheet } from "./dose-sheet";

/**
 * Doses in the order given. Tapping one opens it for editing. `detailed` adds
 * the category, notes and the episode, for a list seen away from its episode.
 */
export function DoseList({
  doses,
  detailed = false,
}: {
  doses: readonly Dose[];
  detailed?: boolean;
}) {
  const [editing, setEditing] = useState<Dose>();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <ul
        className={
          detailed
            ? "divide-y divide-border rounded-card border border-border bg-surface shadow-soft"
            : "space-y-2"
        }
      >
        {doses.map((d) => (
          <DoseRow
            key={d.id}
            dose={d}
            detailed={detailed}
            onOpen={() => {
              setEditing(d);
              setOpen(true);
            }}
          />
        ))}
      </ul>
      {editing && <DoseSheet open={open} onOpenChange={setOpen} dose={editing} />}
    </div>
  );
}

function DoseRow({
  dose,
  detailed,
  onOpen,
}: {
  dose: Dose;
  detailed: boolean;
  onOpen: () => void;
}) {
  const text = useText();
  const { t } = text;
  const { userId, episodes } = useRecords();
  const episode = detailed && episodes.find((e) => e.id === dose.episodeId);
  const row = useRef<HTMLButtonElement>(null);
  return (
    <li className={detailed ? undefined : "rounded-card border border-border bg-surface shadow-soft"}>
      <button
        ref={row}
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium wrap-anywhere">{dose.medicationName}</span>
          <span className="block">{describeTaken(text, dose)}</span>
          <span className="block text-sm text-text-muted wrap-anywhere">
            {[
              detailed && t(`labels.category.${dose.category}`),
              dose.dose,
              dose.effect &&
                t("medication.helpedValue", { answer: t(`labels.effect.${dose.effect}`) }),
              dose.sideEffects && t("medication.sideEffectsValue", { text: dose.sideEffects }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {detailed && dose.notes && (
            <span className="mt-1 block text-sm whitespace-pre-line wrap-anywhere">
              {t("medication.notesValue", { text: dose.notes })}
            </span>
          )}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
      </button>
      {dose.effect === null && (
        <div
          role="group"
          aria-label={t("medication.helpedOn", {
            name: dose.medicationName,
            when: describeTaken(text, dose),
          })}
          className="-mt-3 flex flex-wrap items-center px-4 pb-1 text-sm"
        >
          <span aria-hidden className="mr-1 text-text-muted">
            {t("common.didItHelp")}
          </span>
          {EFFECTS.map((effect) => (
            <button
              key={effect}
              type="button"
              className="min-h-11 min-w-11 rounded-md px-2 text-primary-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              onClick={(event) => {
                ignoreSecondTap(event);
                updateDose(userId, dose, { effect });
                // These buttons go away once answered.
                row.current?.focus({ preventScroll: true });
              }}
            >
              {t(`labels.effect.${effect}`)}
            </button>
          ))}
        </div>
      )}
      {episode && (
        <Link
          href={`/episodes/${episode.id}`}
          className="-mt-3 ml-2 inline-flex min-h-11 max-w-full items-center rounded-lg px-2 text-sm text-primary-strong underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {t("medication.during", {
            episode: `${t(`labels.type.${episode.type}`)}, ${text.dayMonth(episode.startDate)}`,
          })}
        </Link>
      )}
    </li>
  );
}
