"use client";

import { cn } from "cn";
import { Gauge, ListChecks, type LucideIcon, MapPin, NotebookPen, Pill } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createDose, deleteDose } from "@/features/medications/data/medications";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import { medicationChoices } from "@/features/medications/domain/doses";
import { newDose } from "@/features/medications/domain/medication";
import { SymptomPicker } from "@/features/options/components/symptom-picker";
import { symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, localTimeOf } from "@/lib/dates";
import { severityText } from "../domain/describe";
import { locationLabel } from "../domain/details";
import { type Episode, type EpisodeFields, type EpisodeUpdate, MAX_UPDATE_NOTE } from "../domain/episode";
import {
  emptyUpdate, lastPain, previousChoices, putUpdate, SAME_UPDATE_MS,
} from "../domain/updates";
import { LocationPicker } from "./head-map";
import { ignoreSecondTap } from "./second-tap";

type Save = (changes: Partial<EpisodeFields>) => void;
type ListField = "symptomIds" | "painLocationIds";
const TABS = ["pain", "where", "symptoms", "medication", "note"] as const;
type Tab = (typeof TABS)[number];

/**
 * The five quick questions, one at a time and none required. Taps a few
 * minutes apart join one update; later ones start a new update, so what was
 * noted earlier is never changed (D-60).
 */
export function QuickUpdate({
  episode,
  save,
  now,
}: {
  episode: Episode;
  save: Save;
  /** The page's clock, to the minute. */
  now: Date;
}) {
  const text = useText();
  const { t } = text;
  const { userId, doses } = useRecords();
  const [tab, setTab] = useState<Tab>("pain");
  // The update this visit is adding to, while it is recent.
  const [currentId, setCurrentId] = useState<string | null>(null);

  const currentAt = (now: Date) =>
    episode.updates.find(
      (u) => u.id === currentId && now.getTime() - u.at.getTime() < SAME_UPDATE_MS,
    );
  const current = currentAt(now);

  /** Adds to the recent update, or starts one now. */
  function note(change: (u: EpisodeUpdate) => EpisodeUpdate, base: Episode = episode) {
    const at = new Date();
    const update = change(currentAt(at) ?? emptyUpdate(crypto.randomUUID(), at));
    try {
      save(putUpdate(base, update));
      setCurrentId(update.id);
    } catch {
      // At the limit of updates for one episode. The tap changes nothing.
    }
  }

  /** A list the episode keeps as a whole: added items are noted now. */
  function noteList(field: ListField, ids: string[]) {
    const added = ids.filter((id) => !episode[field].includes(id));
    // A removal corrects the episode, and this visit's update, never earlier ones.
    const base = { ...episode, [field]: ids };
    const recent = currentAt(new Date());
    if (added.length === 0 && !recent?.[field].some((id) => !ids.includes(id))) {
      save({ [field]: ids });
      return;
    }
    note((u) => ({ ...u, [field]: [...u[field].filter((id) => ids.includes(id)), ...added] }), base);
  }

  const own = doses.filter((d) => d.episodeId === episode.id);
  const last = lastPain(episode);
  const summary: Record<Tab, string | null> = {
    pain: last?.pain != null ? String(last.pain) : episode.painPeak != null ? String(episode.painPeak) : null,
    where: episode.painLocationIds.length ? String(episode.painLocationIds.length) : null,
    symptoms: episode.symptomIds.length ? String(episode.symptomIds.length) : null,
    medication: own.length ? String(own.length) : null,
    note: null,
  };
  const icons: Record<Tab, LucideIcon> = {
    pain: Gauge, where: MapPin, symptoms: ListChecks, medication: Pill, note: NotebookPen,
  };

  return (
    <section aria-labelledby="quick-update">
      <h2 id="quick-update" className="mb-2 text-sm font-semibold text-text-muted">
        {t("track.quick")}
      </h2>
      <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
        <TabsList className="grid h-auto grid-cols-3 gap-1.5 bg-sunk p-1.5 sm:grid-cols-5">
          {TABS.map((name) => {
            const Icon = icons[name];
            return (
              <TabsTrigger
                key={name}
                value={name}
                className="relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-sm"
              >
                <Icon aria-hidden className="size-5 text-primary-strong" />
                <span>{t(`track.tabs.${name}`)}</span>
                {/* What is recorded, in a corner so labels never wrap. Read after the name. */}
                {summary[name] && (
                  <span className="absolute top-1.5 right-1.5 min-w-5 rounded-full bg-primary px-1.5 text-center text-xs font-semibold text-on-primary">
                    {summary[name]}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
        <div className="mt-3 rounded-card border border-border bg-surface p-4 shadow-soft sm:p-5">
          <TabsContent value="pain">
            <PainNow
              current={current ?? null}
              last={last}
              timeZone={episode.timeZone}
              onPick={(pain) => note((u) => ({ ...u, pain }))}
            />
          </TabsContent>
          <TabsContent value="where" className="space-y-4">
            <h3 className="font-medium">{t("track.whereNow")}</h3>
            <LastTime
              episode={episode}
              field="painLocationIds"
              label={(id) => locationLabel(text, id)}
              onUse={(ids) => noteList("painLocationIds", ids)}
            />
            <LocationPicker
              value={episode.painLocationIds}
              onChange={(ids) => noteList("painLocationIds", ids)}
            />
          </TabsContent>
          <TabsContent value="symptoms" className="space-y-4">
            <h3 className="font-medium">{t("track.symptomsNow")}</h3>
            <SymptomsNow episode={episode} onChange={(ids) => noteList("symptomIds", ids)} />
          </TabsContent>
          <TabsContent value="medication">
            <MedicationNow episode={episode} userId={userId} />
          </TabsContent>
          <TabsContent value="note">
            <NoteNow
              onAdd={(value) =>
                note((u) => ({
                  ...u,
                  note: (u.note ? `${u.note}\n${value}` : value).slice(0, MAX_UPDATE_NOTE),
                }))
              }
            />
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
}

/** Big numbers only: a slider is hard to use with a headache. */
function PainNow({
  current,
  last,
  timeZone,
  onPick,
}: {
  current: EpisodeUpdate | null;
  last: EpisodeUpdate | null;
  timeZone: string;
  onPick: (pain: number | null) => void;
}) {
  const text = useText();
  const { t } = text;
  const chosen = current?.pain ?? null;
  const pick = (n: number) => onPick(chosen === n ? null : n);
  const option = (n: number, className?: string) => (
    <Chip
      key={n}
      pressed={chosen === n}
      aria-label={severityText(text, n)}
      className={cn("min-h-14 text-lg", className)}
      onClick={() => pick(n)}
    >
      {n === 0 ? t("labels.severity.none") : n}
    </Chip>
  );
  return (
    <div role="group" aria-labelledby="pain-now">
      <h3 id="pain-now" className="font-medium">
        {t("track.painNow")}
      </h3>
      <p aria-live="polite" className="mb-3 min-h-6 text-text-muted">
        {chosen !== null && current
          ? t("track.notedAt", { time: text.time(localTimeOf(current.at, timeZone)) })
          : last?.pain != null &&
            t("track.lastNoted", {
              value: severityText(text, last.pain),
              time: text.time(localTimeOf(last.at, timeZone)),
            })}
      </p>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => option(n, "px-1"))}
      </div>
      <p className="my-2 text-sm text-text-muted">{t("episode.severityScale")}</p>
      <div className="flex flex-wrap items-center gap-2">{option(0)}</div>
      <p className="mt-3 text-sm text-text-muted">{t("track.painHint")}</p>
    </div>
  );
}

/** Offers the previous episode's choices. Nothing is added until tapped. */
function LastTime({
  episode,
  field,
  label,
  onUse,
}: {
  episode: Episode;
  field: ListField;
  label: (id: string) => string;
  onUse: (ids: string[]) => void;
}) {
  const { t } = useText();
  const { episodes } = useRecords();
  const [offered] = useState(() => previousChoices(episodes, episode)[field]);
  const missing = offered.filter((id) => !episode[field].includes(id));
  if (missing.length === 0) return null;
  const list = offered.map(label).join(", ");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-primary-soft px-3 py-2">
      <p className="min-w-0 flex-1 break-words">{t("track.lastTime", { list })}</p>
      <Button
        variant="outline"
        size="lg"
        aria-label={t("track.useLastTimeLabel", { list })}
        onClick={() => onUse([...episode[field], ...missing])}
      >
        {t("track.useLastTime")}
      </Button>
    </div>
  );
}

function SymptomsNow({
  episode,
  onChange,
}: {
  episode: Episode;
  onChange: (ids: string[]) => void;
}) {
  const text = useText();
  const { customOptions } = useRecords();
  return (
    <>
      <LastTime
        episode={episode}
        field="symptomIds"
        label={(id) => symptomLabel(text, id, customOptions)}
        onUse={onChange}
      />
      {/* Ordered by how often they were chosen (D-09). */}
      <SymptomPicker value={episode.symptomIds} onChange={onChange} initialCount={8} />
    </>
  );
}

/** One tap for the medications used most recently, the full form for the rest. */
function MedicationNow({ episode, userId }: { episode: Episode; userId: string }) {
  const text = useText();
  const { t } = text;
  const { medications, doses } = useRecords();
  const [logged, setLogged] = useState<{ id: string; name: string; at: Date } | null>(null);
  const [form, setForm] = useState(false);
  const other = useRef<HTMLButtonElement>(null);
  const choices = medicationChoices(medications, doses).slice(0, 3);
  return (
    <div className="space-y-3">
      <h3 className="font-medium">{t("track.medicationNow")}</h3>
      {choices.map((m) => (
        <Button
          key={m.id}
          variant="outline"
          size="lg"
          className="h-auto min-h-14 w-full justify-start gap-3 px-4 text-left whitespace-normal"
          onClick={(event) => {
            ignoreSecondTap(event);
            const at = new Date();
            const id = createDose(userId, newDose(m, at, deviceTimeZone(), episode.id));
            setLogged({ id, name: m.name, at });
          }}
        >
          <Pill aria-hidden className="size-5 text-primary-strong" />
          <span className="min-w-0 flex-1 wrap-anywhere">
            {m.usualDose
              ? t("track.tookNowDose", { name: m.name, dose: m.usualDose })
              : t("track.tookNow", { name: m.name })}
          </span>
        </Button>
      ))}
      <div role="status" className="empty:hidden">
        {logged && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-info px-3 py-2">
            <p className="min-w-0 flex-1 wrap-anywhere">
              {t("medication.doseLogged", {
                name: logged.name,
                when: text.time(localTimeOf(logged.at, deviceTimeZone())),
              })}
            </p>
            <Button
              variant="outline"
              onClick={() => {
                deleteDose(userId, logged.id);
                setLogged(null);
              }}
            >
              {t("common.undo")}
            </Button>
          </div>
        )}
      </div>
      <Button
        ref={other}
        variant={choices.length ? "ghost" : "outline"}
        size="lg"
        className={choices.length ? "w-full text-primary-strong" : "h-auto min-h-14 w-full"}
        onClick={() => setForm(true)}
      >
        {choices.length ? t("track.otherMedication") : t("home.logMedication")}
      </Button>
      <DoseSheet
        open={form}
        onOpenChange={(open) => {
          setForm(open);
          if (!open) setTimeout(() => other.current?.focus());
        }}
        episodeId={episode.id}
      />
    </div>
  );
}

/** Added to the timeline on the button, or when the page is left mid-sentence. */
function NoteNow({ onAdd }: { onAdd: (note: string) => void }) {
  const { t } = useText();
  const [draft, setDraft] = useState("");
  const [added, setAdded] = useState(false);
  const add = () => {
    const value = draft.trim();
    if (!value) return;
    onAdd(value);
    setDraft("");
    setAdded(true);
  };
  const addLatest = useEffectEvent(add);
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && addLatest();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", addLatest);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", addLatest);
      addLatest();
    };
  }, []);
  return (
    <div className="space-y-3">
      <Field label={t("track.noteNow")} hint={t("track.noteHint")}>
        {(props) => (
          <textarea
            {...props}
            rows={3}
            maxLength={MAX_UPDATE_NOTE}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setAdded(false);
            }}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={add} disabled={!draft.trim()}>
          {t("track.addNote")}
        </Button>
        <p role="status" className="text-text-muted">
          {added && t("track.noteAdded")}
        </p>
      </div>
    </div>
  );
}
