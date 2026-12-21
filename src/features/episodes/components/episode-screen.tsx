"use client";

import {
  Activity, Armchair, Clock, Eye, Gauge, Leaf, ListChecks, MapPin, NotebookPen, Pill, Search,
  Shapes,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageSkeleton } from "@/components/ui/skeleton";
import { DoseList } from "@/features/medications/components/dose-list";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { SymptomPicker } from "@/features/options/components/symptom-picker";
import { OptionPicker } from "@/features/options/components/option-picker";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { useOnline, useSavedText } from "@/features/records/components/sync-status";
import { deviceTimeZone } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { deleteEpisode, updateEpisode } from "../data/episodes";
import { describeDuration, describeEnd, describeStart, severityText } from "../domain/describe";
import {
  type Episode,
  type EpisodeFields,
  MAX_SYMPTOMS,
} from "../domain/episode";
import {
  auraTypeLabel,
  locationLabel,
  MAX_TRIGGERS,
  PAIN_QUALITIES,
  qualityLabel,
} from "../domain/details";
import { hasSameClock } from "../domain/time-form";
import { AuraPicker, ListPicker, ReliefPicker } from "./detail-pickers";
import { HeadPreview } from "./head-figure";
import { LocationPicker } from "./head-map";
import { ImpactPicker } from "./impact-picker";
import { NotesField } from "./notes-field";
import { Section, SectionGroup } from "./section";
import { SeverityPicker } from "./severity-picker";
import { TimeEditor, zoneName } from "./time-editor";
import { TypePicker } from "./type-picker";

export function EpisodeScreen({ id }: { id: string }) {
  const { t } = useText();
  const { userId, episodes, doses, isComplete } = useRecords();
  const online = useOnline();
  const router = useRouter();
  const [isDeleted, setIsDeleted] = useState(false);
  const episode = episodes.find((e) => e.id === id);

  // Deleted here: Home is about to open, so there is nothing to explain.
  if (isDeleted) return null;
  if (!episode) {
    if (!isComplete && online) return <PageSkeleton label={t("common.loading")} />;
    return (
      <Page title={t("episode.notFound")}>
        <p>
          {isComplete
            ? t("episode.maybeDeleted")
            : t("episode.notOnDevice")}
        </p>
        <Button asChild className="mt-4">
          <Link href="/home">{t("nav.goHome")}</Link>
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
  const text = useText();
  const { t } = text;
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
    <Page
      title={episode.type === "unsure" ? t("episode.episode") : t(`labels.type.${episode.type}`)}
      back={{ href: "/home", label: t("nav.home") }}
      wide
    >
      <p
        role="status"
        className="sticky top-0 z-10 -mx-4 bg-background px-4 py-2 lg:mx-0 lg:px-0 text-sm text-text-muted empty:hidden"
      >
        {hasChanged && savedText}
      </p>
      {/* The longest group has the second column to itself, so the first has no gap. */}
      <div className="grid items-start gap-6 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr]">
        <SectionGroup title={t("episode.groups.attack")}>
          <Section title={t("common.time")} icon={Clock} value={describeTimes(text, episode)}>
            <TimeEditor episode={episode} onSave={save} />
          </Section>
          <Section title={t("common.type")} icon={Shapes} value={t(`labels.type.${episode.type}`)}>
            <TypePicker value={episode.type} onChange={(type) => save({ type })} />
          </Section>
          <Section
            title={t("episode.severity")}
            icon={Gauge}
            value={episode.painPeak === null ? null : severityText(text, episode.painPeak)}
          >
            <p className="mb-3">{t("episode.severityNote")}</p>
            <SeverityPicker value={episode.painPeak} onChange={(painPeak) => save({ painPeak })} />
          </Section>
          <Section
            title={t("episode.impact")}
            icon={Armchair}
            value={episode.impact && t(`labels.impact.${episode.impact}`)}
          >
            <p className="mb-3">{t("episode.impactNote")}</p>
            <ImpactPicker value={episode.impact} onChange={(impact) => save({ impact })} />
          </Section>
        </SectionGroup>
        <SectionGroup title={t("episode.groups.felt")} className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <Section
            title={t("episode.location")}
            icon={MapPin}
            value={episode.painLocationIds.map((id) => locationLabel(text, id)).join(", ") || null}
            preview={
              episode.painLocationIds.length > 0 && <HeadPreview ids={episode.painLocationIds} />
            }
          >
            <LocationPicker
              value={episode.painLocationIds}
              onChange={(painLocationIds) => save({ painLocationIds })}
            />
          </Section>
          <Section
            title={t("episode.quality")}
            icon={Activity}
            value={episode.painQualityIds.map((id) => qualityLabel(text, id)).join(", ") || null}
          >
            <ListPicker
              label={t("episode.quality")}
              options={PAIN_QUALITIES.map((id) => ({ id, label: qualityLabel(text, id) }))}
              value={episode.painQualityIds}
              onChange={(painQualityIds) => save({ painQualityIds })}
            />
          </Section>
          <Section
            title={t("episode.symptoms")}
            icon={ListChecks}
            value={
              episode.symptomIds.map((id) => symptomLabel(text, id, customOptions)).join(", ") ||
              null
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
                {t("episode.maxSymptoms", { max: MAX_SYMPTOMS })}
              </p>
            )}
            <Link
              href="/settings/symptoms"
              className="mt-2 inline-flex min-h-11 items-center text-primary-strong underline"
            >
              Change this list
            </Link>
          </Section>
          <Section title={t("episode.aura")} icon={Eye} value={describeAura(text, episode)}>
            <p className="mb-3">{t("episode.auraNote")}</p>
            <AuraPicker value={episode.aura} onChange={(aura) => save({ aura })} />
          </Section>
          <Section
            title={t("episode.triggers")}
            icon={Search}
            value={
              episode.triggerIds
                .map((id) => optionLabel(text, "trigger", id, customOptions))
                .join(", ") || null
            }
          >
            <p className="mb-3">{t("episode.triggersNote")}</p>
            <OptionPicker
              kind="trigger"
              value={episode.triggerIds}
              initialCount={Infinity}
              onChange={(triggerIds) => {
                if (triggerIds.length <= MAX_TRIGGERS) save({ triggerIds });
              }}
            />
            <Link
              href="/settings/triggers"
              className="mt-2 inline-flex min-h-11 items-center text-primary-strong underline"
            >
              Change this list
            </Link>
          </Section>
        </SectionGroup>
        <SectionGroup title={t("episode.groups.helped")}>
          <Section
            title={t("episode.medication")}
            icon={Pill}
            value={[...new Set(ownDoses.map((d) => d.medicationName))].join(", ") || null}
          >
            <DoseList doses={ownDoses} />
            <Button variant="outline" className="mt-3" onClick={() => setAddingDose(true)}>
              {t("episode.addMedication")}
            </Button>
          </Section>
          <Section
            title={t("episode.relief")}
            icon={Leaf}
            value={
              episode.reliefMethods
                .map((r) => {
                  const name = optionLabel(text, "relief", r.id, customOptions);
                  return r.helped
                    ? t("episode.reliefHelped", {
                        name,
                        answer: t(`labels.helped.${r.helped}`).toLocaleLowerCase(text.locale),
                      })
                    : name;
                })
                .join("; ") || null
            }
          >
            <ReliefPicker
              value={episode.reliefMethods}
              onChange={(reliefMethods) => save({ reliefMethods })}
            />
            <Link
              href="/settings/relief"
              className="mt-2 inline-flex min-h-11 items-center text-primary-strong underline"
            >
              Change this list
            </Link>
          </Section>
        </SectionGroup>
        <SectionGroup title={t("episode.groups.words")}>
          <Section title={t("common.notes")} icon={NotebookPen} value={episode.notes}>
            <NotesField value={episode.notes} onSave={(notes) => save({ notes })} />
          </Section>
        </SectionGroup>
      </div>
      <Button
        variant="ghost"
        className="mt-6 text-danger"
        onClick={() => setConfirming(true)}
      >
        {t("episode.delete")}
      </Button>
      <DoseSheet open={addingDose} onOpenChange={setAddingDose} episodeId={episode.id} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("episode.deleteTitle")}
        description={t("episode.deleteNote")}
        confirmLabel={t("common.delete")}
        onConfirm={onDelete}
      />
    </Page>
  );
}

function describeAura(text: Text, { aura }: Episode): string | null {
  if (!aura) return null;
  const { t } = text;
  const answer = t(`labels.auraAnswer.${aura.present}`);
  const types = aura.typeIds.map((id) => auraTypeLabel(text, id)).join(", ");
  return types ? t("common.labelled", { label: answer, value: types }) : answer;
}

function describeTimes(text: Text, episode: Episode): string {
  const { t } = text;
  const duration = describeDuration(text, episode);
  const end = describeEnd(text, episode);
  return [
    describeStart(text, episode),
    episode.endDate ? t("episode.endedAt", { when: end }) : end,
    duration && t("episode.lasted", { duration }),
    !hasSameClock(episode.timeZone, deviceTimeZone(), episode.startAt) &&
      t("episode.timeZone", { zone: zoneName(episode.timeZone) }),
  ]
    .filter(Boolean)
    .join("\n");
}
