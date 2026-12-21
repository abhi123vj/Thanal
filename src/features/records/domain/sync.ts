export type SyncState = "synced" | "syncing" | "waiting" | "failed";

export type SyncFacts = {
  /** What the browser says. Only ever used to say less, never "Synced". */
  online: boolean;
  /** Nothing has moved for a while, so the server is probably out of reach. */
  slow: boolean;
  /** A change is not sent yet, or the server has not answered it. */
  hasChanges: boolean;
  /** The server has confirmed every list. */
  isComplete: boolean;
  /** Changes the server refused. */
  failedCount: number;
};

/** "synced" needs the server's word on every change and every list (D-64). */
export function syncState(facts: SyncFacts): SyncState {
  if (facts.failedCount > 0) return "failed";
  if (!facts.online) return "waiting";
  if (!facts.hasChanges && facts.isComplete) return "synced";
  return facts.slow ? "waiting" : "syncing";
}

/**
 * What to say aloud when the state changes, given what was last said. Trouble
 * is said once, and so is its end. Ordinary syncing is never mentioned.
 */
export function announcement(said: SyncState | null, now: SyncState): SyncState | null {
  if (now === "syncing") return said;
  if (now === "synced") return said === null ? null : "synced";
  return now;
}
