"use client";

import { type FormEvent, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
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
const FIRST_SHOWN = 6;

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
    const field = (key: string) => form.querySelector<HTMLInputElement>(`[data-field=${key}] input`);
    const now = new Date();

    const found: Errors = {};
    if (choice === null) found.medication = "chooseMedication";
    if (choice === NEW && !name.trim()) found.medication = "enterName";
    if (!isNow && !date) found.date = "chooseDate";
    // A half-typed time reads as empty, which would silently mean "not known".
    if (!isNow && field("time")?.validity.badInput) found.time = "completeTime";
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
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium">{t("medication.name")}</p>
            <p className="wrap-anywhere">{dose.medicationName}</p>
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
              <legend className="mb-1 font-medium">{t("medication.name")}</legend>
              <div className="flex flex-wrap gap-2">
                {dose && (
                  <Chip pressed={choice === LOGGED} onClick={() => choose(LOGGED)}>
                    <span className="wrap-anywhere">{dose.medicationName}</span>
                  </Chip>
                )}
                {shownChoices.map((m) => (
                  <Chip key={m.id} pressed={choice === m.id} onClick={() => choose(m.id)}>
                    <span className="wrap-anywhere">
                      {m.name}
                      {isRepeated(m) && m.usualDose && `, ${m.usualDose}`}
                    </span>
                  </Chip>
                ))}
                {shownChoices.length < choices.length && (
                  <Button type="button" variant="ghost" size="lg" onClick={() => setShowAll(true)}>
                    {t("common.more")}
                  </Button>
                )}
                <Chip pressed={choice === NEW} onClick={() => choose(NEW)}>
                  {t("medication.new")}
                </Chip>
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
        <legend className="mb-1 font-medium">{t("medication.timeTaken")}</legend>
        {!dose && (
          <div className="flex flex-wrap gap-2">
            <Chip pressed={isNow} onClick={() => setIsNow(true)}>
              {t("medication.now")}
            </Chip>
            <Chip pressed={!isNow} onClick={() => setIsNow(false)}>
              {t("medication.anotherTime")}
            </Chip>
          </div>
        )}
        {!isNow && (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-3">
              <div data-field="date" className="min-w-40 flex-1">
                <Field label={t("common.date")} error={problem(errors.date)}>
                  {(props) => (
                    <input
                      {...props}
                      type="date"
                      max={opened.today}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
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
                    <input
                      {...props}
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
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
          <legend className="mb-1 font-medium">{t("episode.episode")}</legend>
          {linked ? (
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0">{describeEpisode(linked)}</p>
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
              <div className="mt-2 flex flex-col items-start gap-2">
                {linkable.map((e) => (
                  <Button
                    key={e.id}
                    type="button"
                    variant="outline"
                    className="h-auto min-h-11 max-w-full text-left whitespace-normal"
                    onClick={() => setEpisodeId(e.id)}
                  >
                    {t("medication.linkTo", { episode: describeEpisode(e) })}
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
            <legend className="mb-1 font-medium">{t("common.didItHelp")}</legend>
            <div className="flex flex-wrap gap-2">
              {EFFECTS.map((e) => (
                <Chip
                  key={e}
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
        <Button type="button" variant="ghost" className="-ml-4" onClick={() => setShowMore(true)}>
          {t("medication.addMore")}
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
