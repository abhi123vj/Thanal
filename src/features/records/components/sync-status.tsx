"use client";

import { useState, useSyncExternalStore } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { discardFailures, retryFailures } from "../data/records";
import { useRecords } from "./records-provider";

function watchOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
export const useOnline = () =>
  useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);

/** "Saved." or "Saved on this device. Will sync." for one record. */
export function useSavedText(id: string | null): string {
  const { pendingIds, failedCount } = useRecords();
  const { t } = useText();
  if (!id) return "";
  if (!pendingIds.has(id)) return t("sync.saved");
  return t(failedCount > 0 ? "sync.notSaved" : "sync.pending");
}

/** App-wide: offline text, and changes the server refused. */
export function SyncStatus() {
  const online = useOnline();
  const { failedCount, unreadableCount } = useRecords();
  const [confirming, setConfirming] = useState(false);
  const { t } = useText();
  return (
    <div className="mx-auto max-w-[40rem] px-4 print:hidden">
      <p role="status" className="mt-3 rounded-xl bg-info px-3 py-2 text-sm empty:hidden">
        {!online && t("sync.offline")}
      </p>
      {unreadableCount > 0 && (
        <p className="pt-3 text-sm text-text-muted">{t("sync.unreadable")}</p>
      )}
      {failedCount > 0 && (
        <div role="alert" className="mt-3 rounded-xl border border-danger p-4">
          <p>{t("sync.refused", { count: failedCount })}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={retryFailures}>{t("common.tryAgain")}</Button>
            <Button variant="outline" onClick={() => setConfirming(true)}>
              {t("common.discard")}
            </Button>
          </div>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={t("sync.discardTitle")}
            confirmLabel={t("common.discard")}
            onConfirm={discardFailures}
          />
        </div>
      )}
    </div>
  );
}
