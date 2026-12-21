"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/data/session";
import { useRecords } from "@/features/records/components/records-provider";
import { isSynced, waitUntilSynced } from "../data/sync";

/** Signing out clears this device, so it first checks that nothing is lost. */
export function SignOut() {
  const { failedCount } = useRecords();
  const [state, setState] = useState<"idle" | "busy" | "warning" | "waiting" | "failed">("idle");
  // Refused changes never sync by waiting.
  const refused = failedCount > 0;

  async function leave() {
    setState("busy");
    await signOut().catch(() => setState("failed"));
  }
  async function handleSignOut() {
    setState("busy");
    if (!(await isSynced())) setState("warning");
    else await leave();
  }

  useEffect(() => {
    if (state !== "waiting") return;
    let cancelled = false;
    waitUntilSynced().then((synced) => {
      if (cancelled) return;
      if (synced) void leave();
      else setState("warning");
    });
    return () => {
      cancelled = true;
    };
  }, [state]);

  if (state === "warning" || state === "waiting") {
    return (
      <div role="alert" className="rounded-xl border border-danger p-4">
        <p>
          Some changes are saved only on this device. Signing out now would lose them.
          {refused && " Go to the message at the top of the page to try sending them again."}
        </p>
        {state === "waiting" ? (
          <>
            <p className="mt-2">
              Waiting for a connection. You will be signed out once everything is saved.
            </p>
            <Button variant="outline" className="mt-3" onClick={() => setState("idle")}>
              Stay signed in
            </Button>
          </>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {!refused && <Button onClick={() => setState("waiting")}>Wait, then sign out</Button>}
            <Button variant="outline" onClick={() => setState("idle")}>
              Stay signed in
            </Button>
            <Button variant="outline" className="text-danger" onClick={leave}>
              Sign out anyway
            </Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div>
      <Button variant="outline" disabled={state === "busy"} onClick={handleSignOut}>
        Sign out
      </Button>
      <p role="status" className="mt-2 text-danger empty:hidden">
        {state === "failed" && "Signing out did not work. Try again."}
      </p>
    </div>
  );
}
