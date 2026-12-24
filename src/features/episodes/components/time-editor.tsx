"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useText } from "@/components/text-provider";
import { deviceTimeZone, localDateOf } from "@/lib/dates";
import type { Episode } from "../domain/episode";
import {
  type EpisodeTimes,
  hasSameClock,
  readTimeForm,
  sameMoments,
  sameTimes,
  type TimeErrors,
  type TimeForm,
  toTimeForm,
} from "../domain/time-form";
import { type ChangeState, LongEpisodeQuestion, TimeFields } from "./episode-form";

const PAUSE_MS = 800;

type Draft = {
  form: TimeForm;
  state: ChangeState | "saved";
  /** The stored times when the draft was saved, to notice when they change. */
  storedBefore?: EpisodeTimes;
};

/** Saves start and end together, and only when they are valid. */
export function TimeEditor({
  episode,
  onSave,
}: {
  episode: Episode;
  onSave: (times: EpisodeTimes) => void;
}) {
  const { t } = useText();
  const { timeZone } = episode;
  const stored = toTimeForm(episode, timeZone);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<TimeErrors>({});
  const [unconfirmed, setUnconfirmed] = useState<EpisodeTimes | null>(null);
  const [today] = useState(() => localDateOf(new Date(), timeZone));

  if (draft?.storedBefore && !sameTimes(draft.storedBefore, episode)) setDraft(null);

  const save = (times: EpisodeTimes, form: TimeForm) => {
    setUnconfirmed(null);
    if (sameTimes(times, episode)) return setDraft(null);
    onSave(times);
    setDraft({ form, state: "saved", storedBefore: episode });
  };

  const check = (form: TimeForm) => {
    const result = readTimeForm(form, timeZone, new Date(), episode);
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) return setDraft({ form, state: "done" });
    if (result.isLong && !sameMoments(result.times, episode)) {
      setDraft({ form, state: "done" });
      return setUnconfirmed(result.times);
    }
    save(result.times, form);
  };

  const change = (form: TimeForm, state: ChangeState) => {
    // Leaving a group that was not edited is not a change.
    const isSettled = !draft || draft.state === "saved";
    if (state === "done" && isSettled && form === (draft?.form ?? stored)) return;
    if (form !== draft?.form) setUnconfirmed(null);
    if (state === "done") return check(form);
    if (state === "unfinished") setErrors({});
    setDraft({ form, state });
  };

  const checkLatest = useEffectEvent(() => {
    if (draft?.state === "typing") check(draft.form);
  });
  useEffect(() => {
    if (draft?.state !== "typing") return;
    const timer = setTimeout(checkLatest, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft]);
  useEffect(() => () => checkLatest(), []);

  return (
    <div>
      {!hasSameClock(timeZone, deviceTimeZone(), episode.startAt) && (
        <p className="mb-3 text-sm text-text-muted">
          {t("episode.otherZone", { zone: zoneName(timeZone) })}
        </p>
      )}
      <TimeFields
        form={draft?.form ?? stored}
        errors={errors}
        today={today}
        onChange={change}
      />
      {unconfirmed && draft && (
        <LongEpisodeQuestion onConfirm={() => save(unconfirmed, draft.form)} />
      )}
    </div>
  );
}

export const zoneName = (timeZone: string) => timeZone.replaceAll("_", " ");
