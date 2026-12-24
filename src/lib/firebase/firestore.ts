import {
  clearIndexedDbPersistence,
  type Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
} from "firebase/firestore";
import { getFirebaseApp, getSettings } from "./client";

// Kept apart from client.ts so that pages without records do not load Firestore.
let db: Firestore | undefined;

export function getDb(): Firestore {
  if (!db) {
    const emulator = getSettings().firestoreEmulatorHost;
    db = initializeFirestore(getFirebaseApp(), {
      // Entries are kept on the device and sent later when offline (D-13).
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      ...(emulator && { host: emulator, ssl: false }),
    });
  }
  return db;
}

/** Another tab gives up its hold on the copy within a moment of signing out. */
const OTHER_TABS_MS = 8000;

const withLimit = <T>(promise: Promise<T>) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("The local copy is still in use")), OTHER_TABS_MS),
    ),
  ]);

/**
 * Names of the databases Firestore keeps on this device. A tab that is closing
 * can write to one just after another tab deleted it, so look, not assume.
 */
export async function localCopies(): Promise<string[]> {
  if (!indexedDB.databases) return [];
  const all = await indexedDB.databases();
  return all.flatMap(({ name }) => (name?.startsWith("firestore/") ? [name] : []));
}

/**
 * False when this browser gave Firestore no storage, so that changes waiting to
 * be sent live only as long as the page. A browser that cannot say counts as
 * true: keeping them is what getDb() asks for.
 */
export async function isKeptOnDevice(): Promise<boolean> {
  if (typeof indexedDB === "undefined") return false;
  if (!indexedDB.databases) return true;
  return (await localCopies().catch(() => [])).length > 0;
}

function deleteDatabase(name: string) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("The local copy could not be deleted"));
  });
}

/** Removes this device's copy of the records. Reload the page afterwards. */
export async function clearLocalRecords() {
  if (db) {
    const current = db;
    await terminate(current);
    db = undefined;
    // Without a limit, a tab that never lets go would leave this waiting forever.
    await withLimit(clearIndexedDbPersistence(current));
  }
  for (const name of await localCopies()) await withLimit(deleteDatabase(name));
}
