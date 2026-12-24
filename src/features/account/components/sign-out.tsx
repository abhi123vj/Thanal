"use client";

import { useEffect, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/data/session";
import { useRecords } from "@/features/records/components/records-provider";
import { isSynced, waitUntilSynced } from "../data/sync";

/** Signing out clears this device, so it first checks that nothing is lost. */
export function SignOut() {
  const { failedCount } = useRecords();
  const { t } = useText();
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
          {t("account.signOut.wouldLose")}
          {refused && ` ${t("account.signOut.refused")}`}
        </p>
        {state === "waiting" ? (
          <>
            <p className="mt-2">{t("account.signOut.waiting")}</p>
            <Button variant="outline" className="mt-3" onClick={() => setState("idle")}>
              {t("account.signOut.stay")}
            </Button>
          </>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {!refused && (
              <Button onClick={() => setState("waiting")}>{t("account.signOut.wait")}</Button>
            )}
            <Button variant="outline" onClick={() => setState("idle")}>
              {t("account.signOut.stay")}
            </Button>
            <Button variant="outline" className="text-danger" onClick={leave}>
              {t("account.signOut.anyway")}
            </Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div>
      <Button variant="outline" disabled={state === "busy"} onClick={handleSignOut}>
        {t("account.signOut.button")}
      </Button>
      <p role="status" className="mt-2 text-danger empty:hidden">
        {state === "failed" && t("account.signOut.failed")}
      </p>
    </div>
  );
}
