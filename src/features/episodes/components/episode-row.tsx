"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useText } from "@/components/text-provider";
import { describeDuration, describeStart } from "../domain/describe";
import { type Episode, severityBand } from "../domain/episode";

/** One episode in a list. Opens its page. `plain` drops the card, for a list inside one. */
export function EpisodeRow({ episode, plain = false }: { episode: Episode; plain?: boolean }) {
  const text = useText();
  const { t } = text;
  const peak = episode.painPeak;
  const details = [
    peak === null
      ? null
      : peak === 0
        ? t("labels.severity.none")
        : t("labels.severity.named", { value: peak, word: t(`labels.severity.${severityBand(peak)}`) }),
    episode.status === "ongoing" ? t("episode.ongoing") : describeDuration(text, episode),
  ].filter(Boolean);
  return (
    <Link
      href={`/episodes/${episode.id}`}
      className={
        plain
          ? "flex min-h-14 items-center gap-3 rounded-2xl p-3 outline-none transition-colors hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
          : "flex min-h-14 items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-soft outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      }
    >
      <span
        aria-hidden
        className={`size-3 shrink-0 rounded-full border-2 ${
          episode.type === "migraine" ? "border-migraine bg-migraine" : "border-headache"
        }`}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{t(`labels.type.${episode.type}`)}</span>
        <span className="block">{describeStart(text, episode)}</span>
        <span className="block text-sm text-text-muted">{details.join(" · ")}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
    </Link>
  );
}
