import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRecords } from "@/features/records/components/records-provider";
import { useUnsent } from "@/features/records/components/use-sync";
import { updateEpisode } from "../data/episodes";
import { type Episode, type EpisodeFields, episodeFieldsSchema } from "../domain/episode";

type Changes = Partial<EpisodeFields>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Taps closer together than this are sent as one write. */
export const SEND_AFTER_MS = 600;

/**
 * Shows each change in the same frame, and sends quick taps together once
 * they pause (D-61). The records follow a moment later, and a second quick tap
 * must build on the first, not on the old value.
 *
 * Nothing waits for long: leaving the page, hiding it or unmounting sends what
 * is waiting at once, and Firestore keeps it on the device from then (D-36).
 */
export function useEpisodeEdits(stored: Episode) {
  const { userId } = useRecords();
  const [edits, setEdits] = useState<Changes>({});
  const [isWaiting, setIsWaiting] = useState(false);
  useUnsent(isWaiting);
  const unsent = useRef<Changes>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(stored);
  useLayoutEffect(() => {
    latest.current = stored;
  });

  const waiting = Object.fromEntries(
    Object.entries(edits).filter(([key, value]) => !same(value, stored[key as keyof Changes])),
  ) as Changes;
  // Kept while unsent: the stored value has not had a chance to change yet.
  if (!isWaiting && Object.keys(waiting).length < Object.keys(edits).length) setEdits(waiting);

  const episode: Episode = { ...stored, ...(isWaiting ? edits : waiting) };

  const send = useCallback(() => {
    clearTimeout(timer.current);
    const changes = unsent.current;
    unsent.current = {};
    setIsWaiting(false);
    if (Object.keys(changes).length === 0) return;
    try {
      updateEpisode(userId, latest.current, changes);
    } catch {
      // Another device changed the episode so that these no longer fit. The
      // stored record wins, and the screen follows it.
      setEdits({});
    }
  }, [userId]);

  function save(changes: Changes) {
    // Refused here, at the tap, as before: never later in a timer.
    episodeFieldsSchema.parse({ ...episode, ...changes });
    setEdits((current) => ({ ...current, ...changes }));
    unsent.current = { ...unsent.current, ...changes };
    setIsWaiting(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(send, SEND_AFTER_MS);
  }

  /** Drops what has not been sent, before the episode is deleted. */
  const discard = useCallback(() => {
    clearTimeout(timer.current);
    unsent.current = {};
    setIsWaiting(false);
    setEdits({});
  }, []);

  useEffect(() => {
    // Phones close pages in the background without any other warning, and a
    // reload gives no "hidden" event first.
    const onHide = () => document.visibilityState === "hidden" && send();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", send);
    window.addEventListener("beforeunload", send);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", send);
      window.removeEventListener("beforeunload", send);
      send();
    };
  }, [send]);

  return [episode, save, { discard, send }] as const;
}
