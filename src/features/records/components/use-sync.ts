import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { getWriteStatus, markUnsent, watchWriteStatus } from "../data/records";
import { type SyncState, syncState } from "../domain/sync";
import { useRecords } from "./records-provider";

function watchOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
export const useOnline = () =>
  useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);

/** Without an answer for this long, the server is taken to be out of reach. */
export const SLOW_AFTER_MS = 10_000;
/** "Synced" waits this long, so that a run of taps is one quiet spell of syncing. */
export const SETTLE_MS = 700;

/** For a screen that shows a change a moment before it is sent. */
export function useUnsent(isWaiting: boolean) {
  useLayoutEffect(() => (isWaiting ? markUnsent() : undefined), [isWaiting]);
}

export type Sync = {
  state: SyncState;
  /** Something made here has not reached the server. */
  hasChanges: boolean;
  online: boolean;
  lastSyncedAt: number | null;
  failedCount: number;
  failuresKept: boolean;
};

export function useSync(): Sync {
  const { hasUnsynced, isComplete, failedCount } = useRecords();
  const writes = useSyncExternalStore(watchWriteStatus, getWriteStatus, getWriteStatus);
  const online = useOnline();
  const [slow, setSlow] = useState(false);
  const [settled, setSettled] = useState(false);

  const hasChanges = hasUnsynced || writes.outstanding;
  const isBusy = hasChanges || !isComplete;
  // Each accepted change starts the wait again: a long queue is not a stuck one.
  const { lastAcceptedAt } = writes;
  useEffect(() => {
    if (!isBusy || !online) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [isBusy, online, lastAcceptedAt]);

  const state = syncState({ online, slow, hasChanges, isComplete, failedCount });
  const isSynced = state === "synced";
  useEffect(() => {
    if (!isSynced) return;
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => {
      clearTimeout(timer);
      setSettled(false);
    };
  }, [isSynced]);

  return {
    // May say "Synced" late, never early.
    state: isSynced && !settled ? "syncing" : state,
    hasChanges,
    online,
    lastSyncedAt: writes.lastSyncedAt,
    failedCount,
    failuresKept: writes.failuresKept,
  };
}
