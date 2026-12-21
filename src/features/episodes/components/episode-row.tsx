import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { describeDuration, describeStart } from "../domain/describe";
import { type Episode, severityWord, TYPE_LABELS } from "../domain/episode";

/** One episode in a list. Opens its page. */
export function EpisodeRow({ episode }: { episode: Episode }) {
  const details = [
    episode.painPeak === null
      ? null
      : episode.painPeak === 0
        ? "No pain"
        : `Severity ${episode.painPeak}, ${severityWord(episode.painPeak)}`,
    episode.status === "ongoing" ? "Ongoing" : describeDuration(episode),
  ].filter(Boolean);
  return (
    <Link
      href={`/episodes/${episode.id}`}
      className="flex min-h-14 items-center gap-3 rounded-card border border-border bg-surface shadow-soft p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <span
        aria-hidden
        className={`size-3 shrink-0 rounded-full border-2 ${
          episode.type === "migraine" ? "border-migraine bg-migraine" : "border-headache"
        }`}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{TYPE_LABELS[episode.type]}</span>
        <span className="block">{describeStart(episode)}</span>
        <span className="block text-sm text-text-muted">{details.join(" · ")}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
    </Link>
  );
}
