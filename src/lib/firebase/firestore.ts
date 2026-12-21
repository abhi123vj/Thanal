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

/** Removes this device's copy of the records. Reload the page afterwards. */
export async function clearLocalRecords() {
  const current = getDb();
  await terminate(current);
  db = undefined;
  await clearIndexedDbPersistence(current);
}
