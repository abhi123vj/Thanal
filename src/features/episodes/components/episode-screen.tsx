"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DoseList } from "@/features/medications/components/dose-list";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { SymptomPicker } from "@/features/options/components/symptom-picker";
import { OptionPicker } from "@/features/options/components/option-picker";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { useOnline, useSavedText } from "@/features/records/components/sync-status";
import { deviceTimeZone } from "@/lib/dates";
import { deleteEpisode, updateEpisode } from "../data/episodes";
import { describeDuration, describeEnd, describeStart } from "../domain/describe";
import {
  type Episode,
  type EpisodeFields,
  IMPACT_LABELS,
  MAX_SYMPTOMS,
  severityWord,
  TYPE_LABELS,
} from "../domain/episode";
import {
  AURA_ANSWER_LABELS,
  auraTypeLabel,
  HELPED_LABELS,
  locationLabel,
  MAX_TRIGGERS,
  PAIN_QUALITIES,
  qualityLabel,
} from "../domain/details";
import { hasSameClock } from "../domain/time-form";
import { AuraPicker, ListPicker, ReliefPicker } from "./detail-pickers";
import { LocationPicker } from "./head-map";
import { ImpactPicker } from "./impact-picker";
import { NotesField } from "./notes-field";
import { Section } from "./section";
import { SeverityPicker } from "./severity-picker";
import { TimeEditor, zoneName } from "./time-editor";
import { TypePicker } from "./type-picker";

const HOME = { href: "/home", label: "Home" };

export function EpisodeScreen({ id }: { id: string }) {
  const { userId, episodes, doses, isComplete } = useRecords();
  const online = useOnline();
  const router = useRouter();
  const [isDeleted, setIsDeleted] = useState(false);
  const episode = episodes.find((e) => e.id === id);

  // Deleted here: Home is about to open, so there is nothing to explain.
  if (isDeleted) return null;
  if (!episode) {
    if (!isComplete && online) return <p className="p-4 text-text-muted">Loading</p>;
    return (
      <Page title="Episode not found">
        <p>
          {isComplete
            ? "It may have been deleted."
            : "It is not on this device. Connect to the internet to look for it."}
        </p>
        <Button asChild className="mt-4">
          <Link href="/home">Go to Home</Link>
        </Button>
      </Page>
    );
  }
  return (
    <EpisodeDetails
      episode={episode}
      onDelete={() => {
        deleteEpisode(userId, id, doses);
        setIsDeleted(true);
        router.replace("/home");
      }}
    />
  );
}

function EpisodeDetails({ episode, onDelete }: { episode: Episode; onDelete: () => void }) {
  const { userId, customOptions, doses } = useRecords();
  const [hasChanged, setHasChanged] = useState(false);
  const [addingDose, setAddingDose] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const savedText = useSavedText(episode.id);
  const ownDoses = doses.filter((d) => d.episodeId === episode.id);

  const save = (changes: Partial<EpisodeFields>) => {
    updateEpisode(userId, episode, changes);
    setHasChanged(true);
  };

  return (
    <Page title={episode.type === "unsure" ? "Episode" : TYPE_LABELS[episode.type]} back={HOME}>
      <p
        role="status"
        className="sticky top-0 z-10 -mx-4 bg-background px-4 py-2 text-sm text-text-muted empty:hidden"
      >
        {hasChanged && savedText}
      </p>
      <div className="space-y-3">
        <Section title="Type" value={TYPE_LABELS[episode.type]}>
          <TypePicker value={episode.type} onChange={(type) => save({ type })} />
        </Section>
        <Section title="Time" value={describeTimes(episode)}>
          <TimeEditor episode={episode} onSave={save} />
        </Section>
        <Section title="Severity" value={describeSeverity(episode.painPeak)}>
          <p className="mb-3">Worst pain so far. Tap the selected answer to clear it.</p>
          <SeverityPicker value={episode.painPeak} onChange={(painPeak) => save({ painPeak })} />
        </Section>
        <Section
          title="Symptoms"
          value={
            episode.symptomIds.map((id) => symptomLabel(id, customOptions)).join(", ") || null
          }
        >
          <SymptomPicker
            value={episode.symptomIds}
            initialCount={Infinity}
            onChange={(symptomIds) => {
              if (symptomIds.length <= MAX_SYMPTOMS) save({ symptomIds });
            }}
          />
          {episode.symptomIds.length >= MAX_SYMPTOMS && (
            <p className="mt-3 text-sm text-text-muted">
              An episode can have at most {MAX_SYMPTOMS} symptoms.
            </p>
          )}
          <Link
            href="/settings/symptoms"
            className="mt-2 inline-flex min-h-11 items-center text-primary underline"
          >
            Change this list
          </Link>
        </Section>
        <Section
          title="Pain location"
          value={episode.painLocationIds.map(locationLabel).join(", ") || null}
        >
          <LocationPicker
            value={episode.painLocationIds}
            onChange={(painLocationIds) => save({ painLocationIds })}
          />
        </Section>
        <Section
          title="What the pain was like"
          value={episode.painQualityIds.map(qualityLabel).join(", ") || null}
        >
          <ListPicker
            label="What the pain was like"
            options={PAIN_QUALITIES}
            value={episode.painQualityIds}
            onChange={(painQualityIds) => save({ painQualityIds })}
          />
        </Section>
        <Section title="Aura" value={describeAura(episode)}>
          <p className="mb-3">
            Changes in sight, feeling or speech before or during the headache. Tap the selected
            answer to clear it.
          </p>
          <AuraPicker value={episode.aura} onChange={(aura) => save({ aura })} />
        </Section>
        <Section
          title="Possible triggers"
          value={
            episode.triggerIds.map((id) => optionLabel("trigger", id, customOptions)).join(", ") ||
            null
          }
        >
          <p className="mb-3">
            Anything you noticed beforehand. This records what came before, not what caused it.
          </p>
          <OptionPicker
            kind="trigger"
            label="Possible triggers"
            value={episode.triggerIds}
            initialCount={Infinity}
            onChange={(triggerIds) => {
              if (triggerIds.length <= MAX_TRIGGERS) save({ triggerIds });
            }}
          />
          <Link
            href="/settings/triggers"
            className="mt-2 inline-flex min-h-11 items-center text-primary underline"
          >
            Change this list
          </Link>
        </Section>
        <Section
          title="Medication"
          value={[...new Set(ownDoses.map((d) => d.medicationName))].join(", ") || null}
        >
          <DoseList doses={ownDoses} />
          <Button variant="outline" className="mt-3" onClick={() => setAddingDose(true)}>
            Add medication
          </Button>
        </Section>
        <Section
          title="Other relief"
          value={
            episode.reliefMethods
              .map(
                (r) =>
                  `${optionLabel("relief", r.id, customOptions)}${
                    r.helped ? `, helped: ${HELPED_LABELS[r.helped].toLowerCase()}` : ""
                  }`,
              )
              .join("; ") || null
          }
        >
          <ReliefPicker
            value={episode.reliefMethods}
            onChange={(reliefMethods) => save({ reliefMethods })}
          />
          <Link
            href="/settings/relief"
            className="mt-2 inline-flex min-h-11 items-center text-primary underline"
          >
            Change this list
          </Link>
        </Section>
        <Section title="Impact" value={episode.impact && IMPACT_LABELS[episode.impact]}>
          <p className="mb-3">How did it affect your day? Tap the selected answer to clear it.</p>
          <ImpactPicker value={episode.impact} onChange={(impact) => save({ impact })} />
        </Section>
        <Section title="Notes" value={episode.notes}>
          <NotesField value={episode.notes} onSave={(notes) => save({ notes })} />
        </Section>
      </div>
      <Button
        variant="ghost"
        className="mt-6 text-danger"
        onClick={() => setConfirming(true)}
      >
        Delete episode
      </Button>
      <DoseSheet open={addingDose} onOpenChange={setAddingDose} episodeId={episode.id} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this episode?"
        description="Medication you logged will be kept."
        confirmLabel="Delete"
        onConfirm={onDelete}
      />
    </Page>
  );
}

function describeAura({ aura }: Episode): string | null {
  if (!aura) return null;
  const types = aura.typeIds.map(auraTypeLabel).join(", ");
  return types ? `${AURA_ANSWER_LABELS[aura.present]}: ${types}` : AURA_ANSWER_LABELS[aura.present];
}

function describeSeverity(painPeak: number | null): string | null {
  if (painPeak === null) return null;
  return painPeak === 0 ? severityWord(0) : `${painPeak}, ${severityWord(painPeak)}`;
}

function describeTimes(episode: Episode): string {
  const duration = describeDuration(episode);
  const end = describeEnd(episode);
  return [
    describeStart(episode),
    episode.endDate ? `Ended ${end}` : end,
    duration && `Lasted ${duration}`,
    !hasSameClock(episode.timeZone, deviceTimeZone(), episode.startAt) &&
      `Time zone: ${zoneName(episode.timeZone)}`,
  ]
    .filter(Boolean)
    .join("\n");
}
