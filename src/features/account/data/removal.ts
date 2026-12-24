import { deleteUser } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  limit,
  query,
  writeBatch,
} from "firebase/firestore";
import { checkAccount, clearAndGoTo, confirmIdentity, setLeaving } from "@/features/auth/data/session";
import { COLLECTIONS } from "@/features/records/data/records";
import { getDb } from "@/lib/firebase/firestore";

/** Firestore accepts at most 500 changes at once. */
const BATCH = 400;

async function deleteCollections(userId: string) {
  for (const name of COLLECTIONS) {
    const some = query(collection(getDb(), "users", userId, name), limit(BATCH));
    for (;;) {
      const found = await getDocsFromServer(some);
      if (found.empty) break;
      const batch = writeBatch(getDb());
      for (const record of found.docs) batch.delete(record.ref);
      await batch.commit();
    }
  }
}

/**
 * Removes everything stored under the user. Unlike a save, this waits for the
 * server at every step. Safe to repeat after an interruption.
 */
export async function deleteRecords(userId: string): Promise<void> {
  await deleteCollections(userId);
  // Without a profile the rules refuse new records, so after this another
  // device can no longer add any. Then sweep up what it added until now.
  await deleteDoc(doc(getDb(), "users", userId));
  await deleteCollections(userId);
}

// Kept on the device, so an interrupted deletion is still known after a reload.
const UNFINISHED = "thanal-deleting";
export const isDeletionUnfinished = (userId: string) =>
  localStorage.getItem(UNFINISHED) === userId;

/**
 * Rejects if the password or Google account is not right, before anything is
 * deleted. Later failures end in isDeletionUnfinished instead.
 */
export async function deleteAccount(password: string | null): Promise<void> {
  const user = await confirmIdentity(password);
  localStorage.setItem(UNFINISHED, user.uid);
  setLeaving("deleting");
  try {
    await deleteRecords(user.uid);
    await deleteUser(user);
  } catch {
    // Another device may have finished the same deletion first.
    if ((await checkAccount()) !== "gone") {
      setLeaving(null);
      return;
    }
  }
  localStorage.removeItem(UNFINISHED);
  await clearAndGoTo("/");
}
