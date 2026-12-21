import { expect, it } from "vitest";
import { announcement, type SyncFacts, type SyncState, syncState } from "./sync";

const ok: SyncFacts = {
  online: true, slow: false, hasChanges: false, isComplete: true, failedCount: 0,
};

it("says synced only when the server has confirmed everything", () => {
  expect(syncState(ok)).toBe("synced");
  expect(syncState({ ...ok, hasChanges: true })).toBe("syncing");
  expect(syncState({ ...ok, isComplete: false })).toBe("syncing");
});

it("waits when offline or when nothing moves, also with nothing to send", () => {
  expect(syncState({ ...ok, online: false })).toBe("waiting");
  expect(syncState({ ...ok, hasChanges: true, slow: true })).toBe("waiting");
  // Slow describes work under way. Without any, everything is synced.
  expect(syncState({ ...ok, slow: true })).toBe("synced");
});

it("never hides a refused change behind another state", () => {
  for (const change of [{}, { online: false }, { hasChanges: true }, { isComplete: false }]) {
    expect(syncState({ ...ok, ...change, failedCount: 1 })).toBe("failed");
  }
});

it("announces trouble and its end, never ordinary syncing", () => {
  const run = (states: SyncState[]) => {
    let said: SyncState | null = null;
    return states.map((s) => (said = announcement(said, s)));
  };
  expect(run(["syncing", "synced", "syncing", "synced"])).toEqual([null, null, null, null]);
  expect(run(["synced", "waiting", "syncing", "synced", "syncing", "synced"])).toEqual([
    null, "waiting", "waiting", "synced", "synced", "synced",
  ]);
  expect(run(["failed", "syncing", "failed"])).toEqual(["failed", "failed", "failed"]);
});
