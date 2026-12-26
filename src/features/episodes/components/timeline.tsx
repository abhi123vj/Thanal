"use client";

import { CircleDot, Flag, type LucideIcon, NotebookPen, Pill } from "lucide-react";
import { cn } from "cn";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import { TimeField } from "@/components/ui/time-field";
import { DoseSheet } from "@/features/medications/components/dose-sheet";
import type { Dose } from "@/features/medications/domain/medication";
import { symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { isLocalDate, localDateOf, localTimeOf, toInstant } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { optionLabel } from "@/features/options/domain/options";
import { describeTaken } from "@/features/medications/domain/doses";
import { severityText } from "../domain/describe";
import { locationLabel } from "../domain/details";
import {
  type Episode, type EpisodeFields, type EpisodeUpdate, MAX_UPDATE_NOTE,
} from "../domain/episode";
import {
  hasEntriesAfterEnd, painBefore, putUpdate, removeUpdate, type TimelineEntry, timelineOf, untimedOf,
} from "../domain/updates";

type Save = (changes: Partial<EpisodeFields>) => void;

/**
 * Everything with a time, oldest first (D-60). Updates are corrected here, one
 * at a time; nothing else in the list changes when one does.
 */
export function Timeline({
  episode,
  save,
  startEditor,
  review = false,
}: {
  episode: Episode;
  save: Save;
  /** Shown under the start, for "Started earlier?" The end is corrected in the review. */
  startEditor?: React.ReactNode;
  /** On the episode's page: a line to read down, with what has no time after it. */
  review?: boolean;
}) {
  const text = useText();
  const { t } = text;
  const { doses } = useRecords();
  const [editing, setEditing] = useState<string | null>(null);
  const [dose, setDose] = useState<Dose | null>(null);
  const [said, setSaid] = useState("");
  const own = doses.filter((d) => d.episodeId === episode.id);
  const entries = timelineOf(episode, own);
  const startDay = episode.startDate;
  const time = (at: Date) => {
    const day = localDateOf(at, episode.timeZone);
    const clock = text.time(localTimeOf(at, episode.timeZone));
    return day === startDay ? clock : `${text.shortDate(day)}, ${clock}`;
  };
  const toggle = (id: string) => setEditing(editing === id ? null : id);

  return (
    <section aria-labelledby="timeline">
      <h2
        id="timeline"
        className={review ? "text-lg font-semibold" : "mb-2 text-sm font-semibold text-text-muted"}
      >
        {t(review ? "episode.timeline" : "track.timeline")}
      </h2>
      {review && <p className="mb-4 text-sm text-text-muted">{t("episode.timelineNote")}</p>}
      <p role="status" className="mb-2 text-sm text-text-muted empty:hidden">
        {said}
      </p>
      <ol
        className={
          review
            ? "relative space-y-4 before:absolute before:inset-y-3 before:left-4 before:w-px before:bg-control/60"
            : "space-y-2"
        }
      >
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={cn(
              review
                ? "relative pl-12"
                : "rounded-card border border-border bg-surface p-3 shadow-soft sm:p-4",
            )}
          >
            {review && <Dot kind={entry.kind} />}
            <div className={cn("flex items-start gap-3", review && "min-h-8")}>
              <time
                dateTime={entry.at.toISOString()}
                className="min-w-14 shrink-0 pt-0.5 font-semibold tabular-nums"
              >
                {time(entry.at)}
              </time>
              <div className="min-w-0 flex-1 break-words">
                <EntryText entry={entry} doses={own} episode={review ? episode : null} />
              </div>
              <EditButton
                entry={entry}
                open={editing === entry.id}
                label={
                  entry.kind === "dose"
                    ? t("track.editDose", { time: time(entry.at) })
                    : t("track.editUpdateLabel", { time: time(entry.at) })
                }
                hidden={entry.kind === "end" || (entry.kind === "start" && !startEditor)}
                onClick={() => {
                  if (entry.kind === "dose") setDose(own.find((d) => d.id === entry.id) ?? null);
                  else toggle(entry.id);
                }}
              />
            </div>
            {editing === entry.id && entry.kind === "start" && (
              <div className="mt-3">{startEditor}</div>
            )}
            {editing === entry.id && entry.kind === "update" && (
              <UpdateEditor
                update={entry.update}
                timeZone={episode.timeZone}
                onCancel={() => setEditing(null)}
                onSave={(next) => {
                  save(putUpdate(episode, next));
                  setEditing(null);
                  setSaid(t("track.updateChanged"));
                }}
                onRemove={() => {
                  save(removeUpdate(episode, entry.id));
                  setEditing(null);
                  setSaid(t("track.updateRemoved"));
                }}
              />
            )}
          </li>
        ))}
      </ol>
      {hasEntriesAfterEnd(episode, own) && (
        <p className="mt-4 rounded-xl bg-info p-3">{t("episode.afterEndNote")}</p>
      )}
      {review && episode.status === "ongoing" && (
        <p className="mt-4 pl-12 font-medium">{t("episode.stillOngoing")}</p>
      )}
      {review && <UntimedList episode={episode} doses={own} />}
      {episode.status === "ongoing" && episode.updates.length === 0 && own.length === 0 && (
        <p className="mt-2 text-sm text-text-muted">{t("track.timelineEmpty")}</p>
      )}
      {dose && (
        <DoseSheet open onOpenChange={(open) => !open && setDose(null)} dose={dose} />
      )}
    </section>
  );
}

function EditButton({
  entry,
  open,
  label,
  hidden,
  onClick,
}: {
  entry: TimelineEntry;
  open: boolean;
  label: string;
  hidden: boolean;
  onClick: () => void;
}) {
  const { t } = useText();
  if (hidden) return null;
  return (
    <Button
      variant="ghost"
      className="-my-1.5 -mr-2 shrink-0 text-primary-strong"
      aria-label={label}
      aria-expanded={entry.kind === "dose" ? undefined : open}
      onClick={onClick}
    >
      {open ? t("common.cancel") : t("track.editUpdate")}
    </Button>
  );
}

const DOTS: Record<TimelineEntry["kind"], LucideIcon> = {
  start: CircleDot, update: NotebookPen, dose: Pill, end: Flag,
};

/** Sits on the line. The words beside it say the same. */
function Dot({ kind }: { kind: TimelineEntry["kind"] }) {
  const Icon = DOTS[kind];
  return (
    <span
      aria-hidden
      className="absolute top-0 left-0 flex size-8 items-center justify-center rounded-full border border-border bg-primary-soft text-primary-strong"
    >
      <Icon className="size-4" />
    </span>
  );
}

/** Recorded, but nobody said when, so it has no place in the order above. */
function UntimedList({ episode, doses }: { episode: Episode; doses: readonly Dose[] }) {
  const text = useText();
  const { t } = text;
  const { customOptions } = useRecords();
  const found = untimedOf(episode, doses);
  const labelled = (label: string, values: readonly string[]) =>
    values.length > 0 && t("common.labelled", { label, value: values.join(", ") });
  const lines = [
    found.start && t("episode.startedOnDate", { date: text.date(episode.startDate) }),
    found.end === "date" &&
      episode.endDate &&
      t("episode.endedOnDate", { date: text.date(episode.endDate) }),
    found.end === "unknown" && t("episode.endUnknown"),
    found.painPeak !== null &&
      labelled(t("episode.worst"), [severityText(text, found.painPeak)]),
    labelled(t("episode.location"), found.painLocationIds.map((id) => locationLabel(text, id))),
    labelled(
      t("episode.symptoms"),
      found.symptomIds.map((id) => symptomLabel(text, id, customOptions)),
    ),
    ...doses
      .filter((d) => found.doseIds.includes(d.id))
      .map((d) =>
        [d.medicationName, d.dose, describeTaken(text, d), helpedText(text, d)]
          .filter(Boolean)
          .join(", "),
      ),
    labelled(
      t("episode.relief"),
      episode.reliefMethods.map((r) => {
        const name = optionLabel(text, "relief", r.id, customOptions);
        return r.helped
          ? t("episode.reliefHelped", {
              name,
              answer: t(`labels.helped.${r.helped}`).toLocaleLowerCase(text.locale),
            })
          : name;
      }),
    ),
  ].filter((line): line is string => Boolean(line));
  if (lines.length === 0) return null;
  return (
    <div className="mt-5 border-t border-border pt-3">
      <h3 className="text-sm font-semibold text-text-muted">{t("episode.untimed")}</h3>
      <ul className="mt-1 space-y-1">
        {lines.map((line) => (
          <li key={line} className="wrap-anywhere">
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The answer has no time of its own, so it is shown with the dose, not as an event. */
const helpedText = ({ t }: Text, d: Dose) =>
  d.effect && t("medication.helpedValue", { answer: t(`labels.effect.${d.effect}`) });

function EntryText({
  entry,
  doses,
  episode,
}: {
  entry: TimelineEntry;
  doses: readonly Dose[];
  /** Given on the episode's page, where each entry says more. */
  episode: Episode | null;
}) {
  const text = useText();
  const { t } = text;
  if (entry.kind === "start") return <p>{t("track.startEntry")}</p>;
  if (entry.kind === "end") return <p>{t("track.endEntry")}</p>;
  if (entry.kind === "dose") {
    const d = doses.find((x) => x.id === entry.id);
    if (!d) return null;
    return (
      <div className="wrap-anywhere">
        <p>
          <span className="font-medium">{d.medicationName}</span>
          {d.dose && <span className="text-text-muted">, {d.dose}</span>}
        </p>
        {episode &&
          [
            helpedText(text, d),
            d.sideEffects && t("medication.sideEffectsValue", { text: d.sideEffects }),
            d.notes,
          ]
            .filter(Boolean)
            .map((line) => (
              <p key={line} className="text-sm whitespace-pre-line text-text-muted">
                {line}
              </p>
            ))}
      </div>
    );
  }
  return (
    <UpdateText
      update={entry.update}
      before={episode && painBefore(episode.updates, entry.id)}
      text={text}
    />
  );
}

function UpdateText({
  update,
  before,
  text,
}: {
  update: EpisodeUpdate;
  /** The pain noted before this one, to say which way it went. */
  before: number | null;
  text: Text;
}) {
  const { t } = text;
  const { customOptions } = useRecords();
  const lists = [
    update.symptomIds.map((id) => symptomLabel(text, id, customOptions)).join(", "),
    update.painLocationIds.map((id) => locationLabel(text, id)).join(", "),
  ].filter(Boolean);
  return (
    <div className="space-y-0.5">
      {update.pain !== null && (
        <p className="font-medium">{t("track.painEntry", { value: severityText(text, update.pain) })}</p>
      )}
      {update.pain !== null && before !== null && (
        <p className="text-sm text-text-muted">
          {update.pain === before
            ? t("episode.painSame")
            : t(update.pain > before ? "episode.painUp" : "episode.painDown", { value: before })}
        </p>
      )}
      {lists.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {update.note && <p className="whitespace-pre-line text-text-muted">{update.note}</p>}
    </div>
  );
}

/** Time, pain and note. Its symptoms and places go only when the update is removed. */
function UpdateEditor({
  update,
  timeZone,
  onSave,
  onCancel,
  onRemove,
}: {
  update: EpisodeUpdate;
  timeZone: string;
  onSave: (update: EpisodeUpdate) => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const text = useText();
  const { t } = text;
  const [date, setDate] = useState(() => localDateOf(update.at, timeZone));
  const [clock, setClock] = useState(() => localTimeOf(update.at, timeZone));
  const [pain, setPain] = useState(update.pain);
  const [note, setNote] = useState(update.note ?? "");
  // When the editor opened, plus a minute: the clock shows whole minutes.
  const [latest] = useState(() => Date.now() + 60_000);
  const valid = isLocalDate(date) && /^\d{2}:\d{2}$/.test(clock);
  const at = valid ? toInstant(date, clock, timeZone) : null;
  const future = at !== null && at.getTime() > latest;
  const problem = !valid ? t("quickLog.chooseTime") : future ? t("problems.future") : null;
  return (
    <div className="mt-3 space-y-4 border-t border-border pt-3">
      <fieldset>
        <legend className="mb-1 font-medium">{t("track.updateTime")}</legend>
        <div className="flex flex-wrap gap-2">
          <Field label={t("common.date")} className="min-w-36 flex-1">
            {(props) => (
              <DateField
                {...props}
                max={localDateOf(new Date(latest), timeZone)}
                value={date}
                onChange={setDate}
              />
            )}
          </Field>
          <Field label={t("common.time")} className="min-w-28 flex-1" error={problem}>
            {(props) => (
              <TimeField {...props} value={clock} onChange={setClock} />
            )}
          </Field>
        </div>
      </fieldset>
      <div role="group" aria-label={t("track.tabs.pain")}>
        <p className="mb-2 font-medium">{t("track.tabs.pain")}</p>
        <div className="grid grid-cols-6 gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <Chip
              key={n}
              pressed={pain === n}
              aria-label={severityText(text, n)}
              className="px-1"
              onClick={() => setPain(pain === n ? null : n)}
            >
              {n}
            </Chip>
          ))}
        </div>
      </div>
      <Field label={t("track.tabs.note")}>
        {(props) => (
          <textarea
            {...props}
            rows={2}
            maxLength={MAX_UPDATE_NOTE}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          size="lg"
          className="flex-1"
          disabled={!at || future}
          onClick={() =>
            at && onSave({ ...update, at, pain, note: note.trim() ? note.trim() : null })
          }
        >
          {t("track.saveUpdate")}
        </Button>
        <Button variant="outline" size="lg" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
      <Button variant="ghost" className="-ml-4 text-danger" onClick={onRemove}>
        {t("track.removeUpdate")}
      </Button>
    </div>
  );
}
