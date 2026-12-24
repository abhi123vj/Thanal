"use client";

import { cn } from "cn";
import { Check, ChevronDown, Link2, NotebookPen, Pill, Plus, type LucideIcon } from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import { TimeField } from "@/components/ui/time-field";
import { describeStart } from "@/features/episodes/domain/describe";
import type { Episode } from "@/features/episodes/domain/episode";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, localDateOf, localTimeOf } from "@/lib/dates";
import type { Problem } from "@/lib/i18n";
import { createDose, createMedication, deleteDose, updateDose } from "../data/medications";
import {
  describeTaken,
  episodeChoices,
  isInFuture,
  medicationChoices,
  takenOn,
} from "../domain/doses";
import {
  type Category,
  type Dose,
  type DoseFields,
  type Effect,
  EFFECTS,
  type Medication,
  newDose,
} from "../domain/medication";
import { CategoryPicker, NameField } from "./medication-fields";

/** Not a medication ID: a name being typed, and the one the dose already has. */
const NEW = "new";
const LOGGED = "logged";
const FIRST_SHOWN = 4;

/** Something already settled, with a button to change it. */
const PANEL = "flex items-center gap-3 rounded-xl bg-primary-soft px-3 py-2";

type Errors = { medication?: Problem; date?: Problem; time?: Problem };

export type DoseResult = {
  /** null once it is deleted. */
  id: string | null;
  change: "logged" | "updated" | "deleted";
  /** The new dose, when one was logged. */
  logged?: DoseFields;
};

export function DoseForm({
  id,
  episodeId: startingEpisodeId,
  dose,
  onDone,
}: {
  id: string;
  episodeId: string | null;
  dose: Dose | undefined;
  onDone: (result: DoseResult) => void;
}) {
  const text = useText();
  const { t } = text;
  const describeEpisode = (e: Episode) =>
    `${t(`labels.type.${e.type}`)}, ${describeStart(text, e)}`;
  const problem = (key: Problem | undefined) => (key ? t(`problems.${key}`) : undefined);
  const { userId, medications, doses, episodes } = useRecords();
  const finished = useRef(false);

  // Fixed while open, so targets never move.
  const [opened] = useState(() => {
    const zone = dose?.timeZone ?? deviceTimeZone();
    const at = dose?.takenAt ?? new Date();
    return {
      zone,
      at,
      today: localDateOf(new Date(), zone),
      date: localDateOf(at, zone),
      time: dose?.takenPrecision === "dateOnly" ? "" : localTimeOf(at, zone),
      choices: medicationChoices(medications, doses).filter((m) => m.id !== dose?.medicationId),
    };
  });
  const { zone, choices } = opened;

  const [choice, setChoice] = useState<string | null>(
    dose ? LOGGED : choices.length === 0 ? NEW : null,
  );
  const [choosing, setChoosing] = useState(!dose);
  const [showAll, setShowAll] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("acute");
  const [doseText, setDoseText] = useState(dose?.dose ?? "");
  const [isNow, setIsNow] = useState(!dose);
  const [date, setDate] = useState(opened.date);
  const [time, setTime] = useState(opened.time);
  const [halfTyped, setHalfTyped] = useState(false);
  const [approximate, setApproximate] = useState(dose?.takenPrecision === "approximate");
  const [episodeId, setEpisodeId] = useState(dose ? dose.episodeId : startingEpisodeId);
  const [showMore, setShowMore] = useState(Boolean(dose));
  const [effect, setEffect] = useState<Effect | null>(dose?.effect ?? null);
  const [notes, setNotes] = useState(dose?.notes ?? "");
  const [sideEffects, setSideEffects] = useState(dose?.sideEffects ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [confirming, setConfirming] = useState(false);

  const usualDoseOf = (key: string | null) =>
    medications.find((m) => m.id === (key === LOGGED ? dose?.medicationId : key))?.usualDose ?? "";

  function choose(next: string) {
    // Never replace a dose the user typed.
    if (doseText === "" || doseText === usualDoseOf(choice)) {
      setDoseText(next === LOGGED ? (dose?.dose ?? "") : usualDoseOf(next));
    }
    setChoice(next);
    setErrors({ ...errors, medication: undefined });
  }

  /** null when the user left the time as it was. */
  function changedTime(): Pick<DoseFields, "takenAt" | "takenPrecision" | "takenDate"> | null {
    if (isNow) return null;
    const sameMinute = date === opened.date && time === opened.time;
    if (dose && sameMinute && approximate === (dose.takenPrecision === "approximate")) return null;
    const taken = takenOn(date, time || null, zone, approximate);
    // Typed times have no seconds. Reading the same minute back must not move
    // a dose, least of all into the future or to the other side of a clock change.
    return sameMinute && time ? { ...taken, takenAt: opened.at } : taken;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // This form can be inside another one in React's tree.
    event.stopPropagation();
    if (finished.current) return;
    const form = event.currentTarget;
    const now = new Date();

    const found: Errors = {};
    if (choice === null) found.medication = "chooseMedication";
    if (choice === NEW && !name.trim()) found.medication = "enterName";
    if (!isNow && !date) found.date = "chooseDate";
    // A half-typed time reads as empty, which would silently mean "not known".
    if (!isNow && halfTyped) found.time = "completeTime";
    const taken = found.date || found.time ? null : changedTime();
    if (taken && isInFuture(taken, zone, now)) {
      found[taken.takenPrecision === "dateOnly" ? "date" : "time"] = "thisFuture";
    }
    setErrors(found);
    const first = (["medication", "date", "time"] as const).find((key) => found[key]);
    if (first) {
      const target = form.querySelector<HTMLElement>(
        `[data-field=${first}] input, [data-field=${first}] button`,
      );
      target?.focus();
      return;
    }

    finished.current = true;
    const details = {
      dose: doseText.trim() || null,
      effect,
      notes: notes.trim() || null,
      sideEffects: sideEffects.trim() || null,
      ...taken,
    };
    const medication: Medication | undefined =
      choice === NEW
        ? createMedication(userId, {
            name,
            category,
            usualDose: details.dose,
            archived: false,
            startedOn: null,
            stoppedOn: null,
          })
        : choices.find((m) => m.id === choice);

    if (dose) {
      const next: Partial<DoseFields> = {
        ...details,
        episodeId,
        ...(medication && {
          medicationId: medication.id,
          medicationName: medication.name,
          category: medication.category,
        }),
      };
      const changes = Object.fromEntries(
        Object.entries(next).filter(([key, value]) => value !== dose[key as keyof DoseFields]),
      );
      if (Object.keys(changes).length > 0) updateDose(userId, dose, changes);
      onDone({ id: dose.id, change: "updated" });
    } else if (medication) {
      // The episode may have been undone or deleted elsewhere since opening.
      const linked = episodes.some((e) => e.id === episodeId) ? episodeId : null;
      const fields = { ...newDose(medication, now, zone, linked), ...details };
      onDone({ id: createDose(userId, fields), change: "logged", logged: fields });
    }
  }

  const linked = episodes.find((e) => e.id === episodeId);
  const linkable = episodeChoices(episodes, date || opened.today);
  const shownChoices = showAll ? choices : choices.slice(0, FIRST_SHOWN);
  const isRepeated = (m: Medication) => choices.some((o) => o.id !== m.id && o.name === m.name);

  return (
    <form id={id} noValidate onSubmit={submit} className="space-y-6">
      {!choosing && dose ? (
        <div className={PANEL}>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-text-muted">{t("medication.name")}</p>
            <p className="font-medium wrap-anywhere">{dose.medicationName}</p>
          </div>
          <Button
            variant="outline"
            aria-label={t("medication.change")}
            onClick={() => setChoosing(true)}
            type="button"
          >
            {t("common.change")}
          </Button>
        </div>
      ) : (
        <div data-field="medication" className="space-y-4">
          {(choices.length > 0 || dose) && (
            <fieldset aria-describedby={`${id}-medication`}>
              <legend className="mb-2 font-medium">{t("medication.name")}</legend>
              <div className="space-y-2">
                {dose && (
                  <ChoiceRow
                    icon={Pill}
                    label={dose.medicationName}
                    note={dose.dose}
                    pressed={choice === LOGGED}
                    onClick={() => choose(LOGGED)}
                  />
                )}
                {shownChoices.map((m) => (
                  <ChoiceRow
                    key={m.id}
                    icon={Pill}
                    label={m.name}
                    note={m.usualDose}
                    noteInName={isRepeated(m)}
                    pressed={choice === m.id}
                    onClick={() => choose(m.id)}
                  />
                ))}
                {shownChoices.length < choices.length && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    className="w-full text-primary-strong"
                    onClick={() => setShowAll(true)}
                  >
                    {t("common.more")}
                    <ChevronDown aria-hidden />
                  </Button>
                )}
                <ChoiceRow
                  icon={Plus}
                  label={t("medication.new")}
                  pressed={choice === NEW}
                  onClick={() => choose(NEW)}
                />
              </div>
              <p
                id={`${id}-medication`}
                role="alert"
                className="mt-1 text-sm text-danger empty:hidden"
              >
                {choice === null && problem(errors.medication)}
              </p>
            </fieldset>
          )}
          {choice === NEW && (
            <>
              <NameField
                value={name}
                onChange={setName}
                error={problem(errors.medication)}
                medications={medications}
              />
              <CategoryPicker value={category} onChange={setCategory} />
            </>
          )}
        </div>
      )}

      <Field
        label={t("medication.dose")}
        hint={choice === NEW ? t("medication.keptAsUsual") : undefined}
      >
        {(props) => (
          <input
            {...props}
            type="text"
            autoComplete="off"
            maxLength={60}
            value={doseText}
            onChange={(e) => setDoseText(e.target.value)}
          />
        )}
      </Field>

      <fieldset>
        <legend className="mb-2 font-medium">{t("medication.timeTaken")}</legend>
        {!dose && (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-sunk p-1.5">
            <Segment pressed={isNow} onClick={() => setIsNow(true)}>
              {t("medication.now")}
            </Segment>
            <Segment pressed={!isNow} onClick={() => setIsNow(false)}>
              {t("medication.anotherTime")}
            </Segment>
          </div>
        )}
        {!isNow && (
          <div className={cn("space-y-3", !dose && "mt-3")}>
            <div className="flex flex-wrap gap-3">
              <div data-field="date" className="min-w-40 flex-1">
                <Field label={t("common.date")} error={problem(errors.date)}>
                  {(props) => (
                    <DateField {...props} max={opened.today} value={date} onChange={setDate} />
                  )}
                </Field>
              </div>
              <div data-field="time" className="min-w-40 flex-1">
                <Field
                  label={t("common.time")}
                  hint={t("medication.dateOnlyHint")}
                  error={problem(errors.time)}
                >
                  {(props) => (
                    <TimeField
                      {...props}
                      clearable
                      value={time}
                      onChange={(value, partial) => {
                        setTime(value);
                        setHalfTyped(partial);
                      }}
                    />
                  )}
                </Field>
              </div>
            </div>
            {time && (
              <Chip pressed={approximate} onClick={() => setApproximate(!approximate)}>
                {t("common.approximate")}
              </Chip>
            )}
            {zone !== deviceTimeZone() && (
              <p className="text-sm text-text-muted">{t("medication.otherZone", { zone })}</p>
            )}
          </div>
        )}
      </fieldset>

      {(linked || linkable.length > 0) && (
        <fieldset>
          <legend className="mb-2 font-medium">{t("episode.episode")}</legend>
          {linked ? (
            <div className={PANEL}>
              <Link2 aria-hidden className="size-5 shrink-0 text-primary-strong" />
              <p className="min-w-0 flex-1">{describeEpisode(linked)}</p>
              <Button
                type="button"
                variant="outline"
                aria-label={t("medication.removeLink")}
                onClick={() => setEpisodeId(null)}
              >
                {t("common.remove")}
              </Button>
            </div>
          ) : (
            <>
              <p className="text-text-muted">{t("medication.notLinked")}</p>
              <div className="mt-2 space-y-2">
                {linkable.map((e) => (
                  <Button
                    key={e.id}
                    type="button"
                    variant="outline"
                    className="h-auto min-h-14 w-full justify-start gap-3 px-4 text-left whitespace-normal"
                    onClick={() => setEpisodeId(e.id)}
                  >
                    <Link2 aria-hidden className="size-5 text-primary-strong" />
                    <span className="min-w-0 flex-1">
                      {t("medication.linkTo", { episode: describeEpisode(e) })}
                    </span>
                  </Button>
                ))}
              </div>
            </>
          )}
        </fieldset>
      )}

      {showMore ? (
        <>
          <fieldset>
            <legend className="mb-2 font-medium">{t("common.didItHelp")}</legend>
            <div className="flex flex-wrap gap-2">
              {EFFECTS.map((e) => (
                <Chip
                  key={e}
                  className="flex-1"
                  pressed={effect === e}
                  onClick={() => setEffect(effect === e ? null : e)}
                >
                  {t(`labels.effect.${e}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <Field label={t("medication.sideEffects")} hint={t("medication.sideEffectsHint")}>
            {(props) => (
              <textarea
                {...props}
                rows={2}
                maxLength={500}
                value={sideEffects}
                onChange={(e) => setSideEffects(e.target.value)}
              />
            )}
          </Field>
          <Field label={t("common.notes")}>
            {(props) => (
              <textarea
                {...props}
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            )}
          </Field>
        </>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-14 w-full justify-start gap-3 px-4 text-left whitespace-normal"
          onClick={() => setShowMore(true)}
        >
          <NotebookPen aria-hidden className="size-5 text-primary-strong" />
          <span className="min-w-0 flex-1">{t("medication.addMore")}</span>
          <ChevronDown aria-hidden className="size-5 text-text-muted" />
        </Button>
      )}

      {dose && (
        <>
          <Button
            type="button"
            variant="outline"
            className="w-full text-danger"
            onClick={() => setConfirming(true)}
          >
            {t("medication.deleteDose")}
          </Button>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={t("medication.deleteDoseTitle", {
              name: dose.medicationName,
              when: describeTaken(text, dose),
            })}
            description={linked && t("medication.deleteDoseNote")}
            confirmLabel={t("common.delete")}
            onConfirm={() => {
              if (finished.current) return;
              finished.current = true;
              deleteDose(userId, dose.id);
              onDone({ id: null, change: "deleted" });
            }}
          />
        </>
      )}
    </form>
  );
}

/** One choice on a line of its own, like the medications while tracking an episode. */
function ChoiceRow({
  icon: Icon,
  label,
  note,
  noteInName = false,
  pressed,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  note?: string | null;
  /** When the label alone does not tell two rows apart. */
  noteInName?: boolean;
  pressed: boolean;
  onClick: () => void;
}) {
  const id = useId();
  const noteId = note ? `${id}-note` : undefined;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-labelledby={noteInName && noteId ? `${id} ${noteId}` : id}
      aria-describedby={noteInName ? undefined : noteId}
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-2 text-left outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring",
        pressed
          ? "border-primary-strong bg-primary text-on-primary"
          : "border-control bg-surface text-text",
      )}
    >
      <Icon aria-hidden className="size-5 shrink-0 text-primary-strong" />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span id={id} className="block font-medium">
          {label}
        </span>
        {note && (
          <span id={noteId} className={cn("block text-sm", !pressed && "text-text-muted")}>
            {note}
          </span>
        )}
      </span>
      {pressed && <Check aria-hidden className="size-5 shrink-0" />}
    </button>
  );
}

/** Half of an either-or choice. Looks like the tabs. */
function Segment({ pressed, ...props }: React.ComponentProps<"button"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "min-h-12 rounded-lg border px-2 outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring",
        pressed
          ? "border-primary-strong bg-surface font-semibold text-text"
          : "border-transparent text-text",
      )}
      {...props}
    />
  );
}
