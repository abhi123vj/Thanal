"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useRecords } from "@/features/records/components/records-provider";
import { deviceTimeZone, localDateOf } from "@/lib/dates";
import { createEpisode } from "../data/episodes";
import { touchesRange } from "../domain/days";
import { type EpisodeType, newEpisode } from "../domain/episode";
import {
  emptyTimeForm,
  type EpisodeTimes,
  readTimeForm,
  type TimeErrors,
  type TimeForm,
} from "../domain/time-form";
import { LongEpisodeQuestion, TimeFields } from "./episode-form";
import { EpisodeRow } from "./episode-row";
import { takeNewEpisodeDate } from "./new-episode-date";
import { TypePicker } from "./type-picker";

export function NewEpisodeForm() {
  const text = useText();
  const { t } = text;
  const { userId, episodes } = useRecords();
  const router = useRouter();
  const [timeZone] = useState(deviceTimeZone);
  const [today] = useState(() => localDateOf(new Date(), timeZone));
  const [form, setForm] = useState(() => emptyTimeForm(takeNewEpisodeDate() ?? today));
  const [type, setType] = useState<EpisodeType>("migraine");
  const [errors, setErrors] = useState<TimeErrors>({});
  const [unconfirmed, setUnconfirmed] = useState<EpisodeTimes | null>(null);
  const [isAdded, setIsAdded] = useState(false);

  const add = (times: EpisodeTimes) => {
    setIsAdded(true);
    const id = createEpisode(userId, { ...newEpisode(new Date(), timeZone), ...times, type });
    // Back from the new episode should not offer to add it a second time.
    router.replace(`/episodes/${id}`);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isAdded) return;
    const result = readTimeForm(form, timeZone, new Date());
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) return;
    if (result.isLong) setUnconfirmed(result.times);
    else add(result.times);
  };

  const change = (next: TimeForm) => {
    if (next === form) return;
    setForm(next);
    setErrors({});
    setUnconfirmed(null);
  };

  const sameDay = isAdded
    ? []
    : episodes.filter((e) => touchesRange(e, form.startDate, form.startDate));

  return (
    <Page title={t("episode.addPast")} back={{ href: "/history", label: t("nav.history") }}>
      <form noValidate onSubmit={submit}>
        <Card className="space-y-6">
          <div>
            <h2 className="mb-2 text-lg font-semibold">{t("common.type")}</h2>
            <TypePicker value={type} onChange={setType} />
          </div>
          <TimeFields form={form} errors={errors} today={today} onChange={change} />
        </Card>
        {unconfirmed && <LongEpisodeQuestion onConfirm={() => add(unconfirmed)} />}
        {!unconfirmed && (
          <Button type="submit" size="lg" className="mt-4 w-full text-xl" disabled={isAdded}>
            {t("episode.add")}
          </Button>
        )}
      </form>
      {sameDay.length > 0 && (
        <section className="mt-6" aria-labelledby="same-day">
          <h2 id="same-day" className="mb-2 font-semibold">
            {t("episode.sameDay", { date: text.date(form.startDate) })}
          </h2>
          <ul className="space-y-2">
            {sameDay.map((episode) => (
              <li key={episode.id}>
                <EpisodeRow episode={episode} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
