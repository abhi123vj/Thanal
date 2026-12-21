import {
  collection,
  doc,
  type DocumentData,
  FieldValue,
  getDocFromCache,
  onSnapshot,
  serverTimestamp,
  Timestamp,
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

/** A change the server refused. It stays here until retried or discarded. */
export type FailedWrite = { id: string; writes: Write[] };

let failures: readonly FailedWrite[] = [];
const listeners = new Set<() => void>();
function setFailures(next: readonly FailedWrite[]) {
  failures = next;
  for (const listener of listeners) listener();
}

export const getFailures = () => failures;
export function watchFailures(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Saves on this device at once and sends the change when there is a connection.
 * Deliberately returns nothing: the server's answer may take hours, so no
 * caller may wait for it (D-13). Refusals appear in getFailures().
 */
export function commit(writes: Write[]): void {
  if (writes.length === 0) return;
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
  batch.commit().catch(() => {
    setFailures([...failures, { id: crypto.randomUUID(), writes }]);
  });
  // Firestore handles its work in order, so a cache read queued after the
  // write settles once the write is stored. A deleted record is "not found".
  const stored = () => release(kept);
  getDocFromCache(doc(getDb(), writes[0]!.path)).then(stored, stored);
}

/*
 * Firestore stores a change on the device a few milliseconds after commit().
 * A tab closed in that time, or a page reloaded, lost it (D-36). So each
 * change is first kept in localStorage, which is written at once, until
 * Firestore has stored it. Whatever is left is replayed when the app opens.
 */

type Kept = { key: string; id: string } | null;
const outboxKey = (userId: string) => `thanal:outbox:${userId}`;
const SERVER_TIME = { $serverTime: true };

function encode(writes: Write[]): unknown {
  return writes.map((w) =>
    w.kind === "delete"
      ? w
      : {
          ...w,
          data: Object.fromEntries(
            Object.entries(w.data).map(([k, v]) => [
              k,
              v instanceof Date
                ? { $date: v.toISOString() }
                : v instanceof FieldValue
                  ? SERVER_TIME
                  : v,
            ]),
          ),
        },
  );
}

function decode(raw: Write[]): Write[] {
  const value = (v: unknown) => {
    if (v && typeof v === "object" && "$date" in v) return new Date(String(v.$date));
    if (v && typeof v === "object" && "$serverTime" in v) return serverTimestamp();
    return v;
  };
  return raw.map((w) =>
    w.kind === "delete"
      ? w
      : { ...w, data: Object.fromEntries(Object.entries(w.data).map(([k, v]) => [k, value(v)])) },
  );
}

type Entry = { id: string; writes: unknown };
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
  try {
    localStorage.setItem(key, JSON.stringify([...readOutbox(key), { id, writes: encode(writes) }]));
    return { key, id };
  } catch {
    // Storage full or blocked: Firestore still has the change, as before.
    return null;
  }
}

function release(kept: Kept) {
  if (!kept) return;
  const left = readOutbox(kept.key).filter((e) => e.id !== kept.id);
  if (left.length) localStorage.setItem(kept.key, JSON.stringify(left));
  else localStorage.removeItem(kept.key);
}

/**
 * Sends again any change the last visit kept but Firestore had not stored.
 * A creation Firestore did store after all is skipped, so it is not reset.
 */
export async function replayKeptChanges(userId: string): Promise<void> {
  if (typeof localStorage === "undefined") return;
  const key = outboxKey(userId);
  const entries = readOutbox(key);
  if (entries.length === 0) return;
  localStorage.removeItem(key);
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
}

/** In the order they were made, since an edit needs its record to exist. */
export function retryFailures() {
  const again = failures;
  setFailures([]);
  for (const { writes } of again) commit(writes);
}

export const discardFailures = () => setFailures([]);

export type RawRecord = { id: string; data: DocumentData; pending: boolean };

const toDates = (data: DocumentData): DocumentData =>
  Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      value instanceof Timestamp ? value.toDate() : value,
    ]),
  );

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
