import {
  collection,
  doc,
  type DocumentData,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from "firebase/firestore";
import { getDb } from "./firestore";

export type Write =
  | { kind: "create" | "update"; path: string; data: DocumentData; stamp?: false }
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
        : write.kind === "create"
          ? { createdAt: now, updatedAt: now }
          : { updatedAt: now };
    const data = { ...write.data, ...stamps };
    if (write.kind === "create") batch.set(ref, data);
    else batch.update(ref, data);
  }
  batch.commit().catch(() => {
    setFailures([...failures, { id: crypto.randomUUID(), writes }]);
  });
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
