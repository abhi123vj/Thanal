import { useState } from "react";
import { useRecords } from "@/features/records/components/records-provider";
import { updateEpisode } from "../data/episodes";
import type { Episode, EpisodeFields } from "../domain/episode";

type Changes = Partial<EpisodeFields>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Saves each change and shows it in the same frame. The records follow a moment
 * later, and a second quick tap must build on the first, not on the old value.
 */
export function useEpisodeEdits(stored: Episode) {
  const { userId } = useRecords();
  const [edits, setEdits] = useState<Changes>({});
  const waiting = Object.fromEntries(
    Object.entries(edits).filter(([key, value]) => !same(value, stored[key as keyof Changes])),
  ) as Changes;
  if (Object.keys(waiting).length < Object.keys(edits).length) setEdits(waiting);

  const episode: Episode = { ...stored, ...waiting };
  function save(changes: Changes) {
    updateEpisode(userId, episode, changes);
    setEdits((current) => ({ ...current, ...changes }));
  }
  return [episode, save] as const;
}
