"use client";

import { ListChecks, type LucideIcon, MapPin, Pill } from "lucide-react";
import Link from "next/link";
import { useText } from "@/components/text-provider";
import { describeDuration, describeSpan, severityText } from "@/features/episodes/domain/describe";
import { locationLabel } from "@/features/episodes/domain/details";
import type { Episode } from "@/features/episodes/domain/episode";
import type { Dose } from "@/features/medications/domain/medication";
import { type CustomOption, symptomLabel } from "@/features/options/domain/options";
import { monthOf } from "@/lib/dates";
import { severityLevel } from "../domain/calendar";
import { Bars, Mark } from "./month-grid";

/** Longer lists end in "2 more". The rest is on the episode's page. */
const SHOWN = 3;

/** One episode in History's list, with what was recorded about it. Opens its page. */
export function EpisodeEntry({
  episode,
  doses,
  customOptions,
  withMonth,
}: {
  episode: Episode;
  doses: readonly Dose[];
  customOptions: readonly CustomOption[];
  /** For a list that is not under headings by month. */
  withMonth: boolean;
}) {
  const text = useText();
  const { t } = text;
  const peak = episode.painPeak;
  const isOngoing = episode.status === "ongoing";
  const span = describeSpan(text, episode);
  // An ongoing episode has no length yet, so none is shown.
  const duration = describeDuration(text, episode);
  const short = (names: readonly string[]) =>
    names.length > SHOWN
      ? [...names.slice(0, SHOWN), t("units.more", { count: names.length - SHOWN })].join(", ")
      : names.join(", ");
  const medications = [...new Set(doses.map((d) => d.medicationName))].map((name) => {
    const count = doses.filter((d) => d.medicationName === name).length;
    return count > 1 ? `${name} ×${count}` : name;
  });
  return (
    <Link
      href={`/episodes/${episode.id}`}
      className="flex gap-3 rounded-2xl p-3 outline-none transition-colors hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring sm:gap-4 sm:p-4"
    >
      <span className="w-12 shrink-0 text-center">
        <span className="sr-only">{text.date(episode.startDate)}</span>
        <span aria-hidden className="block font-display text-2xl leading-tight tabular-nums">
          {Number(episode.startDate.slice(8))}
        </span>
        <span aria-hidden className="block text-sm text-text-muted">
          {withMonth
            ? `${text.shortMonth(monthOf(episode.startDate))} ${episode.startDate.slice(0, 4)}`
            : text.shortWeekday(episode.startDate)}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5">
          <span className="flex items-center gap-2 font-medium">
            <Mark type={episode.type === "migraine" ? "migraine" : "headache"} />
            {t(`labels.type.${episode.type}`)}
            {isOngoing && (
              <span className="rounded-md border border-migraine px-1.5 text-sm font-normal">
                {t("episode.ongoing")}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2 text-sm">
            {peak === null ? (
              <span className="text-text-muted">{t("labels.severityFilter.not_recorded")}</span>
            ) : (
              <>
                <Bars level={severityLevel(peak)} />
                {peak === 0 ? t("labels.severity.none") : severityText(text, peak)}
              </>
            )}
          </span>
        </span>
        <span className="block">
          {[
            span ?? t("history.noTime"),
            duration,
            !isOngoing && !episode.endDate && t("episode.endUnknown"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <Line
          icon={MapPin}
          label={t("episode.location")}
          value={short(episode.painLocationIds.map((id) => locationLabel(text, id)))}
        />
        <Line
          icon={ListChecks}
          label={t("episode.symptoms")}
          value={short(episode.symptomIds.map((id) => symptomLabel(text, id, customOptions)))}
        />
        <Line icon={Pill} label={t("episode.medication")} value={short(medications)} />
      </span>
    </Link>
  );
}

/** Left out when nothing was recorded: a list of blanks would hide what is there. */
function Line({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  if (!value) return null;
  return (
    <span className="mt-0.5 flex gap-1.5 text-sm text-text-muted">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="sr-only">{label}: </span>
      <span className="min-w-0 wrap-anywhere">{value}</span>
    </span>
  );
}

/** Episodes by the month they started in, keeping the order given. */
export function groupEpisodes(episodes: readonly Episode[]): { month: string; episodes: Episode[] }[] {
  const groups = new Map<string, Episode[]>();
  for (const e of episodes) {
    const month = monthOf(e.startDate);
    const group = groups.get(month);
    if (group) group.push(e);
    else groups.set(month, [e]);
  }
  return [...groups].map(([month, inMonth]) => ({ month, episodes: inMonth }));
}
