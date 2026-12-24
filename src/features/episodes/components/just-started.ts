import type { Episode } from "../domain/episode";

/**
 * Episodes started in this tab. The workspace opens in the same frame as the
 * tap, before the records include the new episode, so the episode itself is
 * kept in memory. That it was started here is also kept in sessionStorage:
 * offline, opening the workspace reloads the page, and its confirmation and
 * Undo must survive that. Only the ID and the time are stored.
 */
const started = new Map<string, Episode>();
const STARTED_FOR_MS = 30 * 60_000;
const key = (id: string) => `thanal:started:${id}`;

export function rememberStart(episode: Episode) {
  started.set(episode.id, episode);
  try {
    sessionStorage.setItem(key(episode.id), String(Date.now()));
  } catch {
    // Storage blocked: the memory copy still covers this page.
  }
}

/** The episode as saved by the tap, until the records include it. */
export const standInFor = (id: string): Episode | undefined => started.get(id);

/** Started in this tab a moment ago, so Undo is offered. */
export function isStartedHere(id: string, now: number): boolean {
  if (started.has(id)) return true;
  try {
    const at = Number(sessionStorage.getItem(key(id)));
    return at > 0 && now - at < STARTED_FOR_MS;
  } catch {
    return false;
  }
}

/** The records have it now. */
export const forgetStandIn = (id: string) => void started.delete(id);

export function forgetStart(id: string) {
  started.delete(id);
  try {
    sessionStorage.removeItem(key(id));
  } catch {
    // As above.
  }
}

/** Home says "Start undone." once, after Undo in the workspace. */
let undone = false;
export const markUndone = () => void (undone = true);
/** Cleared after this task, so a render that runs twice reads the same. */
export function takeUndone(): boolean {
  if (undone) setTimeout(() => (undone = false));
  return undone;
}
