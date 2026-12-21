import {
  collection,
  doc,
  type DocumentData,
  FieldValue,
  getDocFromCache,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  waitForPendingWrites,
  writeBatch,
} from "firebase/firestore";
import { getDb } from "./firestore";

/**
 * "merge" creates the record, or adds its fields to one that exists already:
 * for a record whose ID another device may create at the same time.
 */
export type Write =
  | { kind: "create" | "update" | "merge"; path: string; data: DocumentData; stamp?: false }
  | { kind: "delete"; path: string };

/** A change the server refused. It is kept until retried or discarded. */
export type FailedWrite = { id: string; writes: Write[] };

let failures: readonly FailedWrite[] = [];
const listeners = new Set<() => void>();
function setFailures(next: readonly FailedWrite[]) {
  failures = next;
  storeFailures();
  for (const listener of listeners) listener();
}

export const getFailures = () => failures;
export function watchFailures(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/*
 * What the sync indicator reports (D-64). Firestore's own pending mark covers
 * records in view, but not a deletion, nor a tap that is not sent yet. So every
 * change is counted here from the tap until the server has answered it.
 */
export type WriteStatus = {
  /** A change is not sent, or the server has not answered it. */
  outstanding: boolean;
  /** When the server last accepted a change. Shows that a slow queue moves. */
  lastAcceptedAt: number | null;
  /** When everything here was last known to match the server. */
  lastSyncedAt: number | null;
  /** Refused changes survive closing the app. False if storage is blocked. */
  failuresKept: boolean;
};

/** By order of sending, which is also the order of the server's answers. */
const inFlight = new Map<string, Write[]>();
let unsent = 0;
/** Changes left by an earlier visit, not yet answered. */
let leftovers = 0;
let status: WriteStatus = {
  outstanding: false,
  lastAcceptedAt: null,
  lastSyncedAt: null,
  failuresKept: true,
};
const statusListeners = new Set<() => void>();
function updateStatus(change: Partial<WriteStatus> = {}) {
  const outstanding = inFlight.size > 0 || unsent > 0 || leftovers > 0;
  status = { ...status, ...change, outstanding };
  for (const listener of statusListeners) listener();
}

export const getWriteStatus = () => status;
export function watchWriteStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

/** For a change that is shown but waits a moment before commit(). */
export function markUnsent(): () => void {
  unsent += 1;
  updateStatus();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    unsent -= 1;
    updateStatus();
  };
}

/** The server has just confirmed the lists. Ignored while anything is left. */
export function markSynced() {
  if (!status.outstanding && failures.length === 0) updateStatus({ lastSyncedAt: Date.now() });
}

/**
 * Saves on this device at once and sends the change when there is a connection.
 * Deliberately returns nothing: the server's answer may take hours, so no
 * caller may wait for it (D-13). Refusals appear in getFailures().
 */
export function commit(writes: Write[]): void {
  if (writes.length === 0) return;
  // A newer edit or a deletion wins over an older change that was refused.
  const older = withoutReplaced(failures, writes);
  if (older !== failures) setFailures(older);
  const kept = keep(writes);
  const batch = writeBatch(getDb());
  for (const write of writes) {
    const ref = doc(getDb(), write.path);
    if (write.kind === "delete") {
      batch.delete(ref);
      continue;
    }
    const now = serverTimestamp();
    const stamps =
      write.stamp === false
        ? {}
        : write.kind === "update"
          ? { updatedAt: now }
          : { createdAt: now, updatedAt: now };
    const data = { ...write.data, ...stamps };
    if (write.kind === "create") batch.set(ref, data);
    else if (write.kind === "merge") batch.set(ref, data, { merge: true });
    else batch.update(ref, data);
  }
  const id = kept?.id ?? crypto.randomUUID();
  inFlight.set(id, writes);
  updateStatus();
  batch.commit().then(
    () => {
      inFlight.delete(id);
      release(kept);
      updateStatus({ lastAcceptedAt: Date.now() });
      markSynced();
    },
    () => {
      inFlight.delete(id);
      // Edits made since are still on their way. Trying this one again must
      // not put its older values back over them.
      let refused: readonly FailedWrite[] = [{ id, writes }];
      for (const newer of inFlight.values()) refused = withoutReplaced(refused, newer);
      // Counted as refused before it stops counting as outstanding.
      setFailures([...failures, ...refused]);
      release(kept);
      updateStatus();
    },
  );
  // Firestore handles its work in order, so a cache read queued after the
  // write settles once the write is stored. A deleted record is "not found".
  const stored = () => markStored(kept);
  getDocFromCache(doc(getDb(), writes[0]!.path)).then(stored, stored);
}

/**
 * Leaves out what `newer` sets again or deletes. A refused creation keeps its
 * fields, since the record needs all of them. Unchanged lists come back as is.
 */
function withoutReplaced(
  failed: readonly FailedWrite[],
  newer: readonly Write[],
): readonly FailedWrite[] {
  if (failed.length === 0) return failed;
  let changed = false;
  const left = failed.flatMap((failure) => {
    const writes = failure.writes.flatMap((write): Write[] => {
      const over = newer.find((w) => w.path === write.path);
      if (!over) return [write];
      if (over.kind === "delete") {
        changed = true;
        return [];
      }
      if (write.kind === "delete" || write.kind === "create") return [write];
      const data = Object.entries(write.data).filter(([key]) => !(key in over.data));
      if (data.length === Object.keys(write.data).length) return [write];
      changed = true;
      return data.length ? [{ ...write, data: Object.fromEntries(data) }] : [];
    });
    return writes.length ? [{ ...failure, writes }] : [];
  });
  return changed ? left : failed;
}

/*
 * Firestore stores a change on the device a few milliseconds after commit().
 * A tab closed in that time, or a page reloaded, lost it (D-36). So each
 * change is first kept in localStorage, which is written at once. Whatever
 * Firestore had not stored is replayed when the app opens.
 *
 * It stays there, marked as stored, until the server answers: after a reload
 * Firestore still sends it, but tells nobody if it is refused (D-64).
 */

type Kept = { key: string; id: string } | null;
const outboxKey = (userId: string) => `thanal:outbox:${userId}`;
const SERVER_TIME = { $serverTime: true };

const isPlain = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

/** Dates may sit inside lists and maps too, such as an episode's updates. */
function encodeValue(v: unknown): unknown {
  if (v instanceof Date) return { $date: v.toISOString() };
  if (v instanceof FieldValue) return SERVER_TIME;
  if (Array.isArray(v)) return v.map(encodeValue);
  if (isPlain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)]));
  return v;
}

function decodeValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decodeValue);
  if (!isPlain(v)) return v;
  if ("$date" in v) return new Date(String(v.$date));
  if ("$serverTime" in v) return serverTimestamp();
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeValue(x)]));
}

function encode(writes: Write[]): unknown {
  return writes.map((w) => (w.kind === "delete" ? w : { ...w, data: encodeValue(w.data) }));
}

function decode(raw: Write[]): Write[] {
  return raw.map((w) =>
    w.kind === "delete" ? w : { ...w, data: decodeValue(w.data) as DocumentData },
  );
}

type Entry = { id: string; writes: unknown; stored?: true };
function readOutbox(key: string): Entry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? (parsed as Entry[]) : [];
  } catch {
    return [];
  }
}

function keep(writes: Write[]): Kept {
  const userId = /^users\/([^/]+)/.exec(writes[0]?.path ?? "")?.[1];
  if (!userId || typeof localStorage === "undefined") return null;
  const key = outboxKey(userId);
  const id = crypto.randomUUID();
  // A record deleted before it was confirmed must not be missed later.
  const deleted = new Set(writes.flatMap((w) => (w.kind === "delete" ? [w.path] : [])));
  const before = readOutbox(key).filter(
    (e) => !e.stored || !(e.writes as Write[]).some((w) => deleted.has(w.path)),
  );
  try {
    localStorage.setItem(key, JSON.stringify([...before, { id, writes: encode(writes) }]));
    return { key, id };
  } catch {
    // Storage full or blocked: Firestore still has the change, as before.
    return null;
  }
}

function writeList(key: string, list: readonly unknown[]): boolean {
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list));
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false; // Storage is full or blocked.
  }
}

function release(kept: Kept) {
  if (kept) writeList(kept.key, readOutbox(kept.key).filter((e) => e.id !== kept.id));
}

function markStored(kept: Kept) {
  if (!kept) return;
  const entries = readOutbox(kept.key);
  if (!entries.some((e) => e.id === kept.id)) return; // Already answered.
  writeList(kept.key, entries.map((e) => (e.id === kept.id ? { ...e, stored: true } : e)));
}

/** Set while someone's records are open. Signing out clears every such key. */
let refusedKey: string | null = null;
function storeFailures() {
  if (!refusedKey || typeof localStorage === "undefined") return;
  const list = failures.map((f) => ({ id: f.id, writes: encode(f.writes) }));
  const failuresKept = writeList(refusedKey, list);
  if (failuresKept !== status.failuresKept) updateStatus({ failuresKept });
}

/** Brings back changes refused on an earlier visit, and follows other tabs. */
export function openFailures(userId: string): () => void {
  if (typeof localStorage === "undefined") return () => {};
  const key = `thanal:refused:${userId}`;
  refusedKey = key;
  const read = () => {
    failures = readOutbox(key).map((e) => ({ id: e.id, writes: decode(e.writes as Write[]) }));
    for (const listener of listeners) listener();
  };
  read();
  const onStorage = (event: StorageEvent) => event.key === key && read();
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/**
 * Settles what the last visit left: sends what Firestore had not stored, then
 * waits for the server's answers and looks for refusals.
 */
export async function resumeChanges(userId: string): Promise<void> {
  leftovers += 1;
  updateStatus();
  try {
    const stored = await replayKeptChanges(userId);
    await waitForPendingWrites(getDb());
    await findRefused(userId, stored);
  } catch {
    // Signed out, or the connection went. The next visit looks again.
  } finally {
    leftovers -= 1;
    updateStatus();
  }
}

/**
 * A new record that the server does not have, once every change is answered,
 * was refused. It comes back with its edits as a refused change. A refused
 * edit of an older record cannot be told from one that was replaced since.
 */
async function findRefused(userId: string, ids: ReadonlySet<string>) {
  if (ids.size === 0) return;
  const key = outboxKey(userId);
  const left = () => readOutbox(key).filter((e) => ids.has(e.id));
  const missing = new Set<string>();
  for (const entry of left()) {
    for (const write of entry.writes as Write[]) {
      if (write.kind !== "create" || missing.has(write.path)) continue;
      const found = await getDocFromServer(doc(getDb(), write.path));
      if (!found.exists()) missing.add(write.path);
    }
  }
  // Read again: another tab may have dealt with some, or deleted the record.
  const refused = left().filter((e) => (e.writes as Write[]).some((w) => missing.has(w.path)));
  if (refused.length > 0) {
    setFailures([
      ...failures,
      ...refused.filter((e) => !failures.some((f) => f.id === e.id)).map((e) => ({ id: e.id, writes: decode(e.writes as Write[]) })),
    ]);
  }
  writeList(key, readOutbox(key).filter((e) => !ids.has(e.id)));
}

/**
 * Sends again any change the last visit kept but Firestore had not stored.
 * A creation Firestore did store after all is skipped, so it is not reset.
 * Returns the changes it had stored, which it sends by itself.
 */
async function replayKeptChanges(userId: string): Promise<ReadonlySet<string>> {
  if (typeof localStorage === "undefined") return new Set();
  const key = outboxKey(userId);
  const all = readOutbox(key);
  const stored = all.filter((e) => e.stored);
  const entries = all.filter((e) => !e.stored);
  if (entries.length > 0) writeList(key, stored);
  for (const entry of entries) {
    const writes: Write[] = [];
    for (const write of decode(entry.writes as Write[])) {
      if (write.kind === "create") {
        const found = await getDocFromCache(doc(getDb(), write.path)).then(
          (d) => d.exists(),
          () => false,
        );
        if (found) continue;
      }
      writes.push(write);
    }
    commit(writes);
  }
  return new Set(stored.map((e) => e.id));
}

/** In the order they were made, since an edit needs its record to exist. */
export function retryFailures() {
  const again = failures;
  setFailures([]);
  for (const { writes } of again) commit(writes);
}

export const discardFailures = () => setFailures([]);

export type RawRecord = { id: string; data: DocumentData; pending: boolean };

function toDate(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map(toDate);
  if (isPlain(value)) return toDates(value);
  return value;
}
/** Also inside lists and maps, such as an episode's updates. */
const toDates = (data: DocumentData): DocumentData =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toDate(value)]));

/** `fromCache` stays true until the server has confirmed the list. */
export function watchCollection(
  path: string,
  onChange: (records: RawRecord[], fromCache: boolean) => void,
  onError: () => void,
): () => void {
  return onSnapshot(
    collection(getDb(), path),
    { includeMetadataChanges: true },
    (snapshot) =>
      onChange(
        snapshot.docs.map((d) => ({
          id: d.id,
          data: toDates(d.data({ serverTimestamps: "estimate" })),
          pending: d.metadata.hasPendingWrites,
        })),
        snapshot.metadata.fromCache,
      ),
    onError,
  );
}

export function watchDocument(
  path: string,
  onChange: (record: RawRecord | null, fromCache: boolean) => void,
  onError: () => void,
): () => void {
  return onSnapshot(
    doc(getDb(), path),
    { includeMetadataChanges: true },
    (snapshot) => {
      const data = snapshot.data({ serverTimestamps: "estimate" });
      onChange(
        data
          ? { id: snapshot.id, data: toDates(data), pending: snapshot.metadata.hasPendingWrites }
          : null,
        snapshot.metadata.fromCache,
      );
    },
    onError,
  );
}

/** Puts refused creations and edits back on top of what Firestore holds. */
export function withFailures(
  path: string,
  records: RawRecord[],
  failed: readonly FailedWrite[],
): RawRecord[] {
  if (failed.length === 0) return records;
  const byId = new Map(records.map((r) => [r.id, r]));
  for (const { writes } of failed) {
    for (const write of writes) {
      const cut = write.path.lastIndexOf("/");
      if (write.kind === "delete" || write.path.slice(0, cut) !== path) continue;
      const id = write.path.slice(cut + 1);
      const current = byId.get(id);
      if (write.kind === "update" && !current) continue;
      byId.set(id, { id, data: { ...current?.data, ...write.data }, pending: true });
    }
  }
  return [...byId.values()];
}
