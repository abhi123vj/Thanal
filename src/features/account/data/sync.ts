import { waitForPendingWrites } from "firebase/firestore";
import { getDb } from "@/lib/firebase/firestore";
import { getFailures } from "@/lib/firebase/records";

/**
 * Resolves once the server has answered every change on this device, deletions
 * included. False if it refused any, since those are kept only on this device.
 */
export async function waitUntilSynced(): Promise<boolean> {
  await waitForPendingWrites(getDb());
  // A refusal is recorded just after the wait ends.
  await new Promise((resolve) => setTimeout(resolve));
  return getFailures().length === 0;
}

/** The same question, answered at once: no answer means there is something left. */
export const isSynced = (): Promise<boolean> =>
  Promise.race([
    waitUntilSynced(),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 500)),
  ]);
