"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/components/session-provider";
import {
  checkAccount,
  getLeaving,
  type Leaving,
  setLeaving,
  watchLeaving,
} from "@/features/auth/data/session";
import { useOnline } from "@/features/records/components/sync-status";
import { profileOnServer, watchProfile } from "../data/watch-profile";
import { applyTheme } from "./theme";

/**
 * Deletion removes the profile shortly before the account itself, so when the
 * profile goes, another device may be in the middle of it. Look for a while
 * before letting anyone reach /welcome and start new records.
 */
async function handleRemoved(userId: string) {
  if (getLeaving()) return;
  setLeaving("checking");
  for (const seconds of [0, 1, 2, 3, 4]) {
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    if ((await checkAccount()) === "gone") return; // watchSession clears up.
    // A false alarm: the profile is still there. Let the person carry on.
    if ((await profileOnServer(userId)) === true) break;
  }
  setLeaving(null);
}

/** Follows the profile, and stands in for the page while an account is left. */
export function AccountGuard({ children }: { children: React.ReactNode }) {
  const userId = useSession()?.id;
  const leaving = useSyncExternalStore(watchLeaving, getLeaving, () => null);
  useEffect(() => {
    if (userId) return watchProfile(userId, { theme: applyTheme, removed: () => handleRemoved(userId) });
  }, [userId]);
  return leaving ? <LeavingScreen leaving={leaving} /> : children;
}

const TEXT: Record<Exclude<Leaving, null>, string> = {
  checking: "Checking your account",
  signingOut: "Signing out and clearing this device",
  deleting: "Deleting your account. Keep this page open until it finishes.",
  clearedOffline:
    "You are signed out, and this device's copy of your records is cleared. The sign-in page opens when you are back online.",
  notCleared:
    "You are signed out, but the copy of your records on this device could not be cleared. Close other Thanal tabs, then try again.",
};

function LeavingScreen({ leaving }: { leaving: Exclude<Leaving, null> }) {
  const online = useOnline();
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <h1 className="text-2xl font-semibold">Thanal</h1>
      <p role="status" className="mt-4">
        {TEXT[leaving]}
        {leaving === "deleting" && !online && " It will continue when you are back online."}
      </p>
      {leaving === "notCleared" && (
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Try again
        </Button>
      )}
    </main>
  );
}
